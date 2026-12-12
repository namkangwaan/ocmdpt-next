/**
 * สคริปต์ทดสอบการเข้าถึงเมนูทั้งหมดด้วยสิทธิ์ ADMIN
 * ตรวจสอบว่าแต่ละหน้าสามารถเข้าถึงได้หรือไม่
 */

const adminMenus = [
  { path: '/dashboard', name: 'แดชบอร์ด' },
  { path: '/orders', name: 'รายการคำสั่ง' },
  { path: '/assignments', name: 'มอบหมายงาน' },
  { path: '/tasks', name: 'งานของฉัน' },
  { path: '/reports/progress', name: 'ติดตามสถานะ' },
  { path: '/reports/summary', name: 'รายงานสรุป' },
  { path: '/users', name: 'จัดการผู้ใช้' },
  { path: '/feedback', name: 'ข้อเสนอแนะ' },
  { path: '/admin/logs', name: 'Log Audit' },
  { path: '/admin/api-clients', name: 'Role Group' },
  { path: '/admin/templates', name: 'Manage Templates' },
  { path: '/admin/metrics', name: 'System Metrics' },
  { path: '/swagger/index.html', name: 'API Documentation' },
];

async function testMenuAccess() {
  console.log('🔍 เริ่มทดสอบการเข้าถึงเมนูด้วยสิทธิ์ ADMIN\n');
  console.log('=' .repeat(80));
  
  const results = [];
  
  for (const menu of adminMenus) {
    const url = `http://localhost:3000${menu.path}`;
    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
      });
      
      const status = response.status;
      const accessible = status === 200 || status === 304;
      const redirected = status >= 300 && status < 400;
      
      let statusIcon = '✅';
      let statusText = 'เข้าถึงได้';
      
      if (redirected) {
        statusIcon = '🔄';
        statusText = `Redirect (${status})`;
      } else if (!accessible) {
        statusIcon = '❌';
        statusText = `Error (${status})`;
      }
      
      results.push({
        menu: menu.name,
        path: menu.path,
        status: status,
        accessible: accessible,
        icon: statusIcon,
        text: statusText
      });
      
      console.log(`${statusIcon} ${menu.name.padEnd(25)} | ${menu.path.padEnd(30)} | ${statusText}`);
      
    } catch (error) {
      results.push({
        menu: menu.name,
        path: menu.path,
        status: 'ERROR',
        accessible: false,
        icon: '❌',
        text: error.message
      });
      console.log(`❌ ${menu.name.padEnd(25)} | ${menu.path.padEnd(30)} | Error: ${error.message}`);
    }
  }
  
  console.log('=' .repeat(80));
  console.log('\n📊 สรุปผลการทดสอบ:\n');
  
  const accessible = results.filter(r => r.accessible).length;
  const redirected = results.filter(r => r.status >= 300 && r.status < 400).length;
  const errors = results.filter(r => !r.accessible && r.status !== 'ERROR').length;
  const failed = results.filter(r => r.status === 'ERROR').length;
  
  console.log(`✅ เข้าถึงได้:           ${accessible}/${adminMenus.length}`);
  console.log(`🔄 Redirect:            ${redirected}/${adminMenus.length}`);
  console.log(`❌ HTTP Error:          ${errors}/${adminMenus.length}`);
  console.log(`❌ Connection Failed:   ${failed}/${adminMenus.length}`);
  
  console.log('\n' + '='.repeat(80));
  
  if (redirected > 0) {
    console.log('\n⚠️  หมายเหตุ: หน้าที่มี Redirect อาจต้องการการ Login');
    console.log('   กรุณาตรวจสอบว่าคุณได้ Login ด้วยบัญชี ADMIN แล้วหรือยัง');
  }
  
  if (accessible === adminMenus.length) {
    console.log('\n🎉 ผลการทดสอบ: ผ่าน - เข้าถึงเมนูทั้งหมดได้สำเร็จ!');
  } else {
    console.log('\n⚠️  ผลการทดสอบ: มีเมนูบางส่วนที่ไม่สามารถเข้าถึงได้');
  }
  
  return results;
}

testMenuAccess().catch(console.error);
