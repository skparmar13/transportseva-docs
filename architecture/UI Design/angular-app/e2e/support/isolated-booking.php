<?php
use Illuminate\Support\Str;
use Modules\User\Models\User;
use Modules\Booking\Models\MarketplaceVehicle;
use Modules\Booking\Models\MarketplaceDriver;
use Modules\Booking\Models\MarketplaceBooking;

$root = 'C:/laragon/www/ts/transportseva-api';
chdir($root);
require __DIR__.'/booking-audit-bootstrap.php';
if ($releaseBrowser) {
    // Laravel reads these superglobals before boot. The built-in HTTP server
    // and CLI do not always expose inherited environment variables identically.
    $_ENV['LARAVEL_STORAGE_PATH'] = $_SERVER['LARAVEL_STORAGE_PATH'] =
        $root.'/.phpunit.cache/release-browser-files';
}
// The test database persists encrypted bank and receipt fields across runs.
$testKey = (string) simplexml_load_file($root.'/phpunit.xml')->xpath('//env[@name="APP_KEY"]')[0]['value'];
if ($testKey === '') throw new RuntimeException('Missing PHPUnit application key');
$_ENV['APP_KEY'] = $_SERVER['APP_KEY'] = $testKey;
putenv('APP_KEY='.$testKey);
$app = require $root.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$db = $app['db']->connection();
if (!$app->environment('testing') || config('transportseva.payment_provider') !== 'mock'
    || $db->getConfig('host') !== '127.0.0.1'
    || $db->selectOne('select database() as db')->db !== $expectedDatabase) {
    throw new RuntimeException('Expected local QA database');
}
config(['filesystems.disks.local.root' => storage_path('framework/testing/booking-browser')]);
if (PHP_SAPI === 'cli-server') {
    $app->handleRequest(Illuminate\Http\Request::capture());
    return;
}
$password = trim(stream_get_contents(STDIN));
if (strlen($password) < 20) throw new RuntimeException('Missing fixture password');
if (($argv[1] ?? '') === 'expire-driver-invite') {
    if (!$releaseBrowser) throw new RuntimeException('Browser QA only');
    $carrier = User::where('email','truck-owner-'.$argv[2].'@example.test')->where('user_type','truck-owner')->sole();
    if (!password_verify($password,$carrier->password)) throw new RuntimeException('Wrong QA carrier');
    $changed = $db->table('driver_account_links')->where('owner_uuid',$carrier->uuid)
        ->where('uuid',$argv[3])->where('status','pending')->whereNull('user_uuid')
        ->update(['expires_at'=>now()->subMinute()]);
    if ($changed !== 1) throw new RuntimeException('Missing pending QA invitation');
    return;
}
if (($argv[1] ?? '') === 'release-reviewer') {
    $reviewer = User::where('email', 'admin-'.$argv[2].'@example.test')->where('user_type','admin')->sole();
    if (!password_verify($password, $reviewer->password)) throw new RuntimeException('Wrong QA reviewer');
    $reviewer->roles()->detach();
    return;
}
if (($argv[1] ?? '') === 'review') {
    $booking = MarketplaceBooking::where('uuid', $argv[2])->sole();
    $owner = User::where('uuid', $booking->provider_uuid)->sole();
    $carrierRole = $releaseBrowser && $owner->isTransporter() ? 'transporter' : 'truck-owner';
    if (!password_verify($password, $owner->password) || !preg_match('/^'.$carrierRole.'-[a-z0-9]{12}@example\.test$/', $owner->email)) {
        throw new RuntimeException('Expected this run’s synthetic carrier.');
    }
    $vehicle = MarketplaceVehicle::where('owner_uuid', $owner->uuid)
        ->where('registration_number', $booking->workflow['vehicle_assignment']['vehicle_reg_number'])->sole();
    $driver = MarketplaceDriver::where('owner_uuid', $owner->uuid)
        ->where('uuid', $booking->workflow['driver_assignment']['driver_uuid'])->sole();
    $reviewer = new class {
        use \Tests\Support\CreatesApprovedDispatchEvidence { approveFixtureAssets as public review; }
    };
    $reviewer->review($booking, $vehicle, $driver);
    return;
}
$run = strtolower(Str::random(12));
$edges = ($argv[1] ?? '') === 'driver-edges';
$driverJourney = $edges || ($argv[1] ?? '') === 'driver-access';
if ($driverJourney && !$releaseBrowser) {
    throw new RuntimeException('Driver acceptance requires the browser QA schema.');
}
$driverPhone = '79'.random_int(10000000, 99999999);
$inTransit = ($argv[1] ?? '') === 'continue';
$dispatch = ($argv[1] ?? '') === 'transporter-dispatch';
$needsReviewer = $inTransit || $dispatch || ($argv[1] ?? '') === 'cancellation';
$roles = match ($argv[1] ?? '') {
    'driver-access' => ['driver', 'customer', 'truck-owner'],
    'driver-edges' => ['driver','driver','customer','truck-owner'],
    'transporter-poster' => ['transporter', 'truck-owner'],
    'transporter-carrier' => ['customer', 'transporter'],
    'transporter-dispatch' => ['admin', 'customer', 'transporter'],
    'transporter-pair' => ['transporter', 'transporter'],
    default => $needsReviewer ? ['admin','customer','truck-owner'] : ['customer','truck-owner'],
};
if (in_array('transporter', $roles, true) && !$releaseBrowser) {
    throw new RuntimeException('Transporter acceptance requires the browser QA schema.');
}
foreach ($roles as $index => $role) {
    $account = ($argv[1] ?? '') === 'transporter-pair' && $index === 0 ? 'transporter-poster' : $role;
    if ($edges && $index === 0) $account = 'other-driver';
    $user = new User();
    $user->forceFill([
        'uuid' => (string) Str::uuid(), 'email' => "$account-$run@example.test",
        'first_name' => 'Booking', 'last_name' => 'Tester',
        'phone' => $account === 'other-driver' ? '+9178'.random_int(10000000,99999999)
            : ($role === 'driver' ? '+91'.$driverPhone : '9'.random_int(100000000,999999999)), 'user_type' => $role,
        'password' => $password, 'status' => 'active', 'is_verified' => true,
        'profile_completed_at' => now(), 'email_verified_at' => now(),
    ])->save();
    $actors[$account] = $user;
}
if ($needsReviewer || $edges) {
    $owner = $actors['customer'];
    $load = \Modules\Booking\Models\Load::create([
        'uuid'=>(string)Str::uuid(),'load_reference'=>'QA-L-'.$run,'posted_by_uuid'=>$owner->uuid,
        'posted_by_role'=>'shipper','posted_by_name'=>'QA Owner','pickup_city'=>'Noida','drop_city'=>'Jaipur',
        'material'=>'Steel coils','weight_tons'=>10,'vehicle_type'=>'Open Body Truck','budget'=>20000,'status'=>'booked',
    ]);
    $application = \Modules\Booking\Models\LoadApplication::create([
        'uuid'=>(string)Str::uuid(),'application_reference'=>'QA-A-'.$run,'load_uuid'=>$load->uuid,
        'applicant_uuid'=>$user->uuid,'applicant_role'=>$dispatch ? 'transporter' : 'truck-owner','applicant_name'=>'QA Carrier',
        'vehicle_reg_number'=>'QA'.strtoupper($run),'vehicle_type'=>'Open Body Truck','availability'=>'Today',
        'quoted_amount'=>19000,'status'=>'accepted',
    ]);
    $booking = MarketplaceBooking::create([
        'uuid'=>(string)Str::uuid(),'booking_reference'=>'QA-C-'.$run,'load_uuid'=>$load->uuid,
        'application_uuid'=>$application->uuid,'owner_uuid'=>$owner->uuid,'provider_uuid'=>$user->uuid,
        'gross_freight'=>19000,'shipper_fee'=>1003,'provider_fee'=>1003,
        'status'=>$inTransit ? 'in_transit' : 'confirmed',
        'workflow'=>$inTransit ? [
            'vehicle_assignment'=>['mode'=>'Own Fleet','vehicle_reg_number'=>$application->vehicle_reg_number],
            'driver_assignment'=>['driver_name'=>'QA Dispatch Driver'],
            'loading_completed_at'=>now()->subMinutes(25)->toIso8601String(),
            'loading_confirmed_at'=>now()->subMinutes(20)->toIso8601String(),
            'trip_started_at'=>now()->subMinutes(15)->toIso8601String(),
        ] : ($dispatch || $edges ? ['delivery_policy_version'=>1] : []),
    ]);
    foreach (['owner'=>$owner,'provider'=>$user] as $side=>$party) {
        \Modules\Booking\Models\BookingTokenOrder::create([
            'uuid'=>(string)Str::uuid(),'booking_uuid'=>$booking->uuid,'party_uuid'=>$party->uuid,
            'party_role'=>$side,'amount'=>1000,'currency'=>'INR','status'=>'paid',
        ]);
    }
    if ($needsReviewer && $releaseBrowser && ! $db->table('roles')->where('name','Admin')->exists()) {
        $db->table('roles')->insert(['uuid'=>(string)Str::uuid(), 'name'=>'Admin', 'status'=>true]);
    }
    if ($needsReviewer) $role = \Modules\Role\Models\Role::where('name','Admin')->where('status',true)->sole();
    if ($needsReviewer && !$dispatch) {
        $actors['admin']->roles()->attach($role->uuid);
        echo json_encode(['run'=>$run, 'booking'=>$booking->only(['uuid','booking_reference'])]);
        return;
    }
}
// Synthetic recipient for the isolated reporting flow. No bank provider is involved.
\App\Models\RecipientBankAccount::create([
    'uuid' => (string) Str::uuid(), 'user_uuid' => $user->uuid, 'version' => 1,
    'holder_name' => 'QA Synthetic Recipient', 'account_number' => '0000123456789012',
    'last_four' => '9012', 'ifsc' => 'TEST0000001', 'bank_name' => 'QA Synthetic Bank',
    'sharing_consent' => true, 'status' => 'manually_reviewed', 'reviewed_at' => now(),
    'review_method' => 'manual_document_review', 'evidence_reference' => 'Isolated QA fixture',
]);
$registration = 'QA'.strtoupper($run);
MarketplaceVehicle::query()->create([
    'uuid' => (string) Str::uuid(), 'owner_uuid' => $user->uuid,
    'registration_number' => $registration, 'vehicle_type' => 'Open Body Truck',
    'make' => 'Tata', 'model' => 'Test', 'capacity_tons' => 20,
    'status' => 'available', 'created_by' => $user->uuid,
]);
$driverId = (string) Str::uuid();
MarketplaceDriver::create([
    'uuid' => $driverId, 'owner_uuid' => $user->uuid, 'name' => 'QA Dispatch Driver',
    'phone' => $driverPhone, 'license_number' => 'QADL'.strtoupper($run),
    'status' => 'available', 'created_by' => $user->uuid,
]);
if ($dispatch || $edges) {
    if ($dispatch) $actors['admin']->roles()->attach($role->uuid);
    echo json_encode(compact('run','registration','driverId') + ['booking'=>$booking->only(['uuid','booking_reference'])]);
} else {
    echo json_encode(compact('run','registration','driverId'));
}
