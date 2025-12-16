import http from 'http';

console.log('Testing proxy configuration...\n');

// Test 1: Direct backend connection
console.log('Test 1: Direct backend connection (port 3001)');
const test1 = http.get('http://localhost:3001/api/health', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log(`  Status: ${res.statusCode}`);
    console.log(`  Response: ${data.substring(0, 100)}`);
    console.log('  ✓ Backend is running\n');
    
    // Test 2: Proxy connection
    console.log('Test 2: Proxy connection (port 3000 -> 3001)');
    const test2 = http.get('http://localhost:3000/api/health', (res2) => {
      let data2 = '';
      res2.on('data', chunk => data2 += chunk);
      res2.on('end', () => {
        console.log(`  Status: ${res2.statusCode}`);
        console.log(`  Response: ${data2.substring(0, 100)}`);
        if (res2.statusCode === 200 && data === data2) {
          console.log('  ✓ Proxy is working correctly!');
          console.log('\n✅ All tests passed!');
          process.exit(0);
        } else {
          console.log('  ✗ Proxy test failed');
          process.exit(1);
        }
      });
    });
    
    test2.on('error', (err) => {
      console.log(`  ✗ Proxy connection failed: ${err.message}`);
      console.log('  Make sure frontend dev server is running: cd frontend && npm run dev');
      process.exit(1);
    });
  });
});

test1.on('error', (err) => {
  console.log(`  ✗ Backend connection failed: ${err.message}`);
  console.log('  Make sure backend server is running: cd backend && npm start');
  process.exit(1);
});
