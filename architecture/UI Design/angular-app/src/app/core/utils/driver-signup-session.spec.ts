import {pendingSignupContact} from './signup-otp-session';
describe('Invitation-only Driver signup context',()=>{
 afterEach(()=>sessionStorage.clear());
 it('requires a private driver invitation and rejects an uninvited role',()=>{sessionStorage.setItem('transportseva.pending_signup',JSON.stringify({mobile:'9876543210',role:'driver'}));expect(pendingSignupContact()).toBeNull();});
 it('retains the driver invitation for OTP verification without changing public signup shape',()=>{const code='TS-DI-'+'a'.repeat(43);sessionStorage.setItem('transportseva.pending_signup',JSON.stringify({mobile:'9876543210',role:'driver',driver_invitation_token:code}));expect(pendingSignupContact()).toEqual({phone:'+919876543210',role:'driver',driverInvitationToken:code});sessionStorage.setItem('transportseva.pending_signup',JSON.stringify({mobile:'9876543210',role:'shipper',driver_invitation_token:code}));expect(pendingSignupContact()).toEqual({phone:'+919876543210',role:'shipper'});});
});
