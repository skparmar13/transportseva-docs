import {test, expect} from '@playwright/test';

test.use({trace:'off', screenshot:'off', video:'off'});

for (const role of ['transporter','truck-owner']) {
  test(role + ' confirms availability and cannot override reservations', async ({page,baseURL}) => {
    test.skip(baseURL !== 'http://localhost:4300','Local fixtures only');
    await page.addInitScript(() => localStorage.setItem('transportseva.access_token','fixture-only'));
    const uuid = '12345678-1234-4321-8765-123456789012';
    let status = 'available';
    let busy = false;
    await page.route('**/api/**', route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      const reply = (data:unknown) => route.fulfill({json:{success:true,data}});
      if (path === '/api/auth/me') return reply({uuid:'qa',full_name:'QA Owner',email:'qa@example.test',role,status:'active'});
      if (path.startsWith('/api/fleet-compliance/')) return reply({current:null,subject:{},keys:['rc','fitness'],history:[]});
      if (path.startsWith('/api/marketplace-vehicles/'+uuid)) {
        if (req.method() === 'PATCH') {
          expect(path).toBe('/api/marketplace-vehicles/'+uuid+'/availability');
          expect(req.postDataJSON()).toEqual({status:'maintenance',expected_status:'available'});
          status = 'maintenance';
        }
        return reply({uuid,status,is_busy:busy,availability_status:busy?'reserved':status,registration_number:'QA14AA1234',
          make:'Test',model:'Fleet',vehicle_type:'32ft Trailer',capacity_tons:18});
      }
      return reply([]);
    });
    await page.goto('/'+role+(role==='transporter'?'/fleet/':'/vehicles/')+uuid);
    const button = (name:string) => page.getByRole('button',{name,exact:true});
    await button('Maintenance').click();
    await expect(page.getByText(/withdraws current listings/)).toBeVisible();
    await button('Cancel').click();
    expect(status).toBe('available');
    await button('Maintenance').click();
    await button('Confirm change').click();
    await expect(button('Maintenance')).toBeDisabled();
    await expect(page.getByText('Availability updated.')).toBeVisible();
    busy = true;
    status = 'available';
    await page.reload();
    await expect(page.getByText('Availability is managed by the current booking.')).toBeVisible();
    await expect(button('Offline')).toHaveCount(0);
  });
}
