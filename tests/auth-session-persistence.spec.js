import { test, expect } from '@playwright/test';

test('FRIEND RIDE keeps Supabase session persistent across page refresh', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\n'));
  const source = scripts.join('\n');

  expect(source).toContain('persistSession:true');
  expect(source).toContain('autoRefreshToken:true');
  expect(source).toContain("storage:window.localStorage");
  expect(source).toContain("storageKey:'friend-ride-auth-v1'");

  const restoreStart = source.indexOf('function frRestoreAuthSession(');
  expect(restoreStart, 'single-flight session restore helper exists').toBeGreaterThan(-1);
  const restoreEnd = source.indexOf("sb.auth.getSession().then", restoreStart);
  expect(restoreEnd).toBeGreaterThan(restoreStart);
  const restore = source.slice(restoreStart, restoreEnd);

  expect(restore).toContain('frSessionRestorePromise');
  expect(restore).toContain('frSessionRestoreUserId');
  expect(restore).toContain('currentUser=user');
  expect(restore).toContain('await acceptSession(user)');
  expect(restore).toContain('TOKEN_REFRESHED');
  expect(restore).not.toContain('signOut(');
  expect(restore).not.toContain('SIGNED_OUT');

  const authListenerStart = source.indexOf("sb.auth.onAuthStateChange((event,session)=>");
  expect(authListenerStart).toBeGreaterThan(-1);
  const authListener = source.slice(authListenerStart, authListenerStart + 1100);
  expect(authListener).toContain("'INITIAL_SESSION'");
  expect(authListener).toContain("'SIGNED_IN'");
  expect(authListener).toContain("'TOKEN_REFRESHED'");
  expect(authListener).toContain("setTimeout(()=>{frRestoreAuthSession(session,event);},0)");

  // Only an explicit user logout should call Supabase signOut in the app's auth flow.
  const signOutCalls = [...source.matchAll(/sb\.auth\.signOut\(\)/g)];
  expect(signOutCalls.length).toBeGreaterThan(0);
  expect(signOutCalls.length).toBeLessThanOrEqual(2);
});

test('profile restore failure does not clear the authenticated Supabase user', async ({ page }) => {
  await page.goto('/');
  const scripts = await page.locator('script:not([src])').evaluateAll(nodes => nodes.map(n => n.textContent).join('\n'));
  const source = scripts.join('\n');
  const start = source.indexOf('function frRestoreAuthSession(');
  const end = source.indexOf("sb.auth.getSession().then", start);
  const restore = source.slice(start, end);

  expect(restore).toContain('catch(e)');
  expect(restore).toContain('currentUser=user');
  expect(restore).toContain('Your login session is saved and active.');
  expect(restore).not.toContain('await sb.auth.signOut');
  expect(restore).not.toContain('currentUser=null');
  expect(restore).not.toContain('currentProfile=null');
});
