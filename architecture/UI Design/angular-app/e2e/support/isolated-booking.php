<?php
use Illuminate\Support\Str;
use Modules\User\Models\User;
use Modules\Booking\Models\MarketplaceVehicle;
use Modules\Booking\Models\MarketplaceDriver;
use Modules\Booking\Models\MarketplaceBooking;

$root = 'C:/laragon/www/ts/transportseva-api';
chdir($root);
require __DIR__.'/booking-audit-bootstrap.php';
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
    || $db->selectOne('select database() as db')->db !== 'transportseva_employee_test') {
    throw new RuntimeException('Expected local QA database');
}
config(['filesystems.disks.local.root' => storage_path('framework/testing/booking-browser')]);
if (PHP_SAPI === 'cli-server') {
    $app->handleRequest(Illuminate\Http\Request::capture());
    return;
}
$password = trim(stream_get_contents(STDIN));
if (strlen($password) < 20) throw new RuntimeException('Missing fixture password');
if (($argv[1] ?? '') === 'review') {
    $booking = MarketplaceBooking::where('uuid', $argv[2])->sole();
    $owner = User::where('uuid', $booking->provider_uuid)->sole();
    if (!password_verify($password, $owner->password) || !preg_match('/^truck-owner-[a-z0-9]{12}@example\.test$/', $owner->email)) {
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
foreach (['customer', 'truck-owner'] as $role) {
    $user = new User();
    $user->forceFill([
        'uuid' => (string) Str::uuid(), 'email' => "$role-$run@example.test",
        'first_name' => 'Booking', 'last_name' => 'Tester',
        'phone' => '9'.random_int(100000000,999999999), 'user_type' => $role,
        'password' => $password, 'status' => 'active', 'is_verified' => true,
        'profile_completed_at' => now(), 'email_verified_at' => now(),
    ])->save();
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
    'phone' => '9'.random_int(100000000,999999999), 'license_number' => 'QADL'.strtoupper($run),
    'status' => 'available', 'created_by' => $user->uuid,
]);
echo json_encode(compact('run','registration','driverId'));
