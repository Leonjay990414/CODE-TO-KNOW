async function runTest() {
  const baseUrl = 'http://localhost:4001/api';

  console.log('--- 1. Fetching CSRF token ---');
  const csrfRes = await fetch(`${baseUrl}/auth/csrf-token`);
  const csrfCookies = csrfRes.headers.get('set-cookie') || '';
  const csrfData = await csrfRes.json();
  console.log('CSRF Result:', csrfData);
  console.log('Set-Cookie:', csrfCookies);

  const xsrfMatch = csrfCookies.match(/XSRF-TOKEN=([^;]+)/);
  const xsrfCookie = xsrfMatch ? xsrfMatch[0] : '';
  const token = csrfData.data.csrfToken;

  const headers = {
    'Content-Type': 'application/json',
    'Origin': 'http://localhost:3000',
    'Cookie': xsrfCookie,
    'x-csrf-token': token,
  };

  const studentEmail = `student.audit.${Date.now()}@codetoknow.edu`;
  console.log('\n--- 2. Registering Student:', studentEmail, '---');
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: studentEmail,
      password: 'Password123!',
      displayName: '實測學生學員',
    }),
  });
  const regCookies = regRes.headers.get('set-cookie') || '';
  const regData = await regRes.json();
  console.log('Register HTTP Status:', regRes.status);
  console.log('Register Response:', regData);

  console.log('\n--- 3. Logging in as Registered Student ---');
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: {
      ...headers,
      'Cookie': `${xsrfCookie}; ${regCookies}`,
    },
    body: JSON.stringify({
      email: studentEmail,
      password: 'Password123!',
    }),
  });
  const loginCookies = loginRes.headers.get('set-cookie') || '';
  const loginData = await loginRes.json();
  console.log('Login HTTP Status:', loginRes.status);
  console.log('Login Response:', loginData);

  console.log('\n--- 4. Checking /api/auth/me Session ---');
  // Extract sessionId and signature cookie
  const sessionCookies = [xsrfCookie, loginCookies].filter(Boolean).join('; ');
  const meRes = await fetch(`${baseUrl}/auth/me`, {
    headers: {
      'Origin': 'http://localhost:3000',
      'Cookie': sessionCookies,
    },
  });
  const meData = await meRes.json();
  console.log('/api/auth/me HTTP Status:', meRes.status);
  console.log('/api/auth/me Response:', meData);

  console.log('\n--- 5. Checking Student Dashboard API ---');
  const dashRes = await fetch(`${baseUrl}/student/dashboard`, {
    headers: {
      'Origin': 'http://localhost:3000',
      'Cookie': sessionCookies,
    },
  });
  const dashData = await dashRes.json();
  console.log('/student/dashboard HTTP Status:', dashRes.status);
  console.log('/student/dashboard Response:', dashData);
}

runTest().catch(console.error);
