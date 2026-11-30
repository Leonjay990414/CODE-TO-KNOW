async function runSecuritySuite() {
  const baseUrl = 'http://localhost:4001/api';

  console.log('========================================================');
  console.log('       ACCOUNT & SECURITY EXTENSIVE TEST SUITE          ');
  console.log('========================================================\n');

  // 1. Fetch CSRF Token
  const csrfRes = await fetch(`${baseUrl}/auth/csrf-token`);
  const csrfCookies = csrfRes.headers.get('set-cookie') || '';
  const csrfData = await csrfRes.json();
  const xsrfMatch = csrfCookies.match(/XSRF-TOKEN=([^;]+)/);
  const xsrfCookie = xsrfMatch ? xsrfMatch[0] : '';
  const token = csrfData.data.csrfToken;

  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Origin': 'http://localhost:3000',
    'Cookie': xsrfCookie,
    'x-csrf-token': token,
  };

  const results: { test: string; status: 'PASS' | 'FAIL'; note: string }[] = [];

  // Test 1: CSRF Protection - Missing x-csrf-token
  const noCsrfRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Origin': 'http://localhost:3000',
      'Cookie': xsrfCookie,
    },
    body: JSON.stringify({ email: 'fake@example.com', password: 'Password123!', displayName: '測試' }),
  });
  results.push({
    test: 'CSRF Protection (Missing Token)',
    status: noCsrfRes.status === 403 ? 'PASS' : 'FAIL',
    note: `HTTP ${noCsrfRes.status} on missing CSRF header`,
  });

  // Test 2: Invalid Email
  const badEmailRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify({ email: 'not-an-email', password: 'Password123!', displayName: '測試者' }),
  });
  results.push({
    test: 'Invalid Email Format Rejection',
    status: badEmailRes.status === 400 ? 'PASS' : 'FAIL',
    note: `HTTP ${badEmailRes.status}`,
  });

  // Test 3: Weak / Non-compliant Password (<8 chars or no numbers/letters)
  const weakPassRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify({ email: 'valid.user@example.com', password: 'short', displayName: '測試者' }),
  });
  results.push({
    test: 'Weak Password Rejection (<8 chars)',
    status: weakPassRes.status === 400 ? 'PASS' : 'FAIL',
    note: `HTTP ${weakPassRes.status}`,
  });

  // Test 4: Blank Fields Rejection
  const blankRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify({ email: '', password: '', displayName: '' }),
  });
  results.push({
    test: 'Blank Fields Validation',
    status: blankRes.status === 400 ? 'PASS' : 'FAIL',
    note: `HTTP ${blankRes.status}`,
  });

  // Test 5: Duplicate Email Registration
  const dupEmail = `dup.${Date.now()}@codetoknow.edu`;
  await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify({ email: dupEmail, password: 'Password123!', displayName: '初次註冊' }),
  });
  const dupRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify({ email: dupEmail, password: 'Password123!', displayName: '重複註冊' }),
  });
  results.push({
    test: 'Duplicate Email Conflict Handling',
    status: dupRes.status === 409 ? 'PASS' : 'FAIL',
    note: `HTTP ${dupRes.status} (ConflictError: 此電子郵件已被註冊)`,
  });

  // Test 6: Login Error Handling (Wrong Password)
  const wrongPassRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify({ email: dupEmail, password: 'WrongPassword999!' }),
  });
  results.push({
    test: 'Login Wrong Password Rejection',
    status: wrongPassRes.status === 401 ? 'PASS' : 'FAIL',
    note: `HTTP ${wrongPassRes.status} (UnauthorizedError)`,
  });

  // Test 7: Unauthorized Role Access (Guest accessing student dashboard)
  const guestRes = await fetch(`${baseUrl}/student/dashboard`, {
    headers: { 'Origin': 'http://localhost:3000' },
  });
  results.push({
    test: 'Guest Protection on Student Dashboard',
    status: guestRes.status === 401 ? 'PASS' : 'FAIL',
    note: `HTTP ${guestRes.status} (Unauthorized)`,
  });

  // Test 8: Student accessing Admin endpoints (RBAC isolation)
  const studentLoginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify({ email: dupEmail, password: 'Password123!' }),
  });
  const studentCookies = studentLoginRes.headers.get('set-cookie') || '';
  const authStudentCookies = [xsrfCookie, studentCookies].filter(Boolean).join('; ');

  const adminEndpointRes = await fetch(`${baseUrl}/admin/teacher-applications`, {
    headers: {
      ...defaultHeaders,
      'Cookie': authStudentCookies,
    },
  });
  results.push({
    test: 'Student Blocked from Admin Endpoints (RBAC)',
    status: adminEndpointRes.status === 403 ? 'PASS' : 'FAIL',
    note: `HTTP ${adminEndpointRes.status} (Forbidden)`,
  });

  // Test 9: Profile Update
  const updateProfRes = await fetch(`${baseUrl}/auth/profile`, {
    method: 'PATCH',
    headers: {
      ...defaultHeaders,
      'Cookie': authStudentCookies,
    },
    body: JSON.stringify({
      nickname: '新設定暱稱',
      bio: '這是學員的學習自介',
    }),
  });
  results.push({
    test: 'User Profile Update (PATCH /auth/profile)',
    status: updateProfRes.status === 200 ? 'PASS' : 'FAIL',
    note: `HTTP ${updateProfRes.status}`,
  });

  // Test 10: Logout & Session Invalidation
  const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
    method: 'POST',
    headers: {
      ...defaultHeaders,
      'Cookie': authStudentCookies,
    },
  });
  const checkPostLogoutRes = await fetch(`${baseUrl}/auth/me`, {
    headers: {
      ...defaultHeaders,
      'Cookie': authStudentCookies,
    },
  });
  results.push({
    test: 'Logout & Session Cleared',
    status: logoutRes.status === 200 && checkPostLogoutRes.status === 401 ? 'PASS' : 'FAIL',
    note: `Logout HTTP ${logoutRes.status}, subsequent /me HTTP ${checkPostLogoutRes.status}`,
  });

  // Test 11: Forgot Password API
  const forgotRes = await fetch(`${baseUrl}/auth/forgot-password`, {
    method: 'POST',
    headers: defaultHeaders,
    body: JSON.stringify({ email: dupEmail }),
  });
  results.push({
    test: 'Forgot Password Endpoint',
    status: forgotRes.status === 200 ? 'PASS' : 'FAIL',
    note: `HTTP ${forgotRes.status}`,
  });

  console.table(results);

  const allPass = results.every((r) => r.status === 'PASS');
  console.log('\nAccount Security Suite Status:', allPass ? 'ALL TESTS PASS (11/11)' : 'FAILURES DETECTED');
}

runSecuritySuite().catch(console.error);
