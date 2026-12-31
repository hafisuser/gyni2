import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAccountApprovedMailHandler } from '../server/account-approved-mail.mjs';

const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const env={CONTACT_ALLOWED_ORIGINS:'https://www.example.org',SUPPORT_DATABASE_URL:'https://example.supabase.co',SUPPORT_DATABASE_SECRET_KEY:'secret-test',RESEND_API_KEY:'re_test',CONTACT_MAIL_FROM:'contact@example.org'};
async function call(handler, changes={}) {
  const req={method:'POST',headers:{'content-type':'application/json',origin:'https://www.example.org',authorization:'Bearer session-test',...changes.headers},body:changes.body ?? {id},...changes.request};
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(x){this.body=JSON.parse(x);}};
  await handler(req,res); return res;
}
function fakeClient({admin=true,confirmed=true,status='approved',targetConfirmed=true,targetEmail='person@example.org',anonymous=false}={}) {
  return {auth:{getUser:async()=>({data:{user:{is_anonymous:anonymous,email_confirmed_at:confirmed?'now':null,app_metadata:{role:admin?'admin':'member'}}}}),admin:{getUserById:async()=>({data:{user:{email_confirmed_at:targetConfirmed?'now':null,email:targetEmail}}})}},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{id,email:'person@example.org',status,user_id:'11111111-1111-4111-8111-111111111111'}})})})})};
}
test('notification : admin confirmé, décision approuvée et adresse vérifiée requis', async()=>{
  const calls=[];
  const handler=createAccountApprovedMailHandler({env,clientFactory:()=>fakeClient(),fetcher:async(url,options)=>{calls.push({url,options});return {ok:true};}});
  assert.equal((await call(handler)).statusCode,200);
  assert.equal(calls.length,1); assert.equal(calls[0].url,'https://api.resend.com/emails');
  assert.equal(calls[0].options.headers['Idempotency-Key'],`account-approved/${id}`);
  const payload=JSON.parse(calls[0].options.body); assert.deepEqual(payload.to,['person@example.org']); assert.match(payload.text,/https:\/\/www\.example\.org\/connexion/);
  assert.equal((await call(handler,{headers:{origin:'https://evil.example'}})).statusCode,403);
  assert.equal((await call(handler,{headers:{authorization:''}})).statusCode,401);
  assert.equal((await call(handler,{body:{id:'invalid'}})).statusCode,400);
  assert.equal(calls.length,1);
  for (const [state,status] of [[{admin:false},403],[{confirmed:false},403],[{anonymous:true},403],[{status:'pending'},404],[{targetConfirmed:false},409],[{targetEmail:'other@example.org'},409]]) {
    const h=createAccountApprovedMailHandler({env,clientFactory:()=>fakeClient(state),fetcher:async()=>{throw Error('unexpected');}});
    assert.equal((await call(h)).statusCode,status);
  }
});
test('notification : panne ou configuration absente ne confirme pas la livraison',async()=>{
  const h=createAccountApprovedMailHandler({env,clientFactory:()=>fakeClient(),fetcher:async()=>({ok:false})});
  assert.equal((await call(h)).statusCode,503);
  const missing=createAccountApprovedMailHandler({env:{...env,RESEND_API_KEY:''},clientFactory:()=>{throw Error('unexpected');}});
  assert.equal((await call(missing)).statusCode,503);
});
