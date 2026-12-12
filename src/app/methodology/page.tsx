import Link from "next/link";

const FORMULAS = [
  {
    title: "อัตราปิดงานสำเร็จ (Completion Rate)",
    formula: "(จำนวนคำสั่งสถานะ PROPOSED ÷ จำนวนคำสั่งทั้งหมด) × 100",
    meaning: "ชี้วัดประสิทธิผลปลายทางของกระบวนการตรวจสอบ",
  },
  {
    title: "ความครอบคลุมการมอบหมาย (Assignment Coverage)",
    formula: "(จำนวนคำสั่งที่มีผู้รับผิดชอบ ÷ จำนวนคำสั่งทั้งหมด) × 100",
    meaning: "สะท้อนความชัดเจนในการกำหนดผู้รับผิดชอบ",
  },
  {
    title: "ความครบถ้วนร่องรอยตรวจสอบ (Audit Trail Coverage)",
    formula: "(จำนวนคำสั่งที่มี status history อย่างน้อย 1 รายการ ÷ จำนวนคำสั่งทั้งหมด) × 100",
    meaning: "ยืนยันว่ากระบวนการสามารถตรวจสอบย้อนหลังได้",
  },
];

const LIMITS = [
  "หน้า public แสดงข้อมูลสรุปเชิงระบบ ไม่เปิดเผยข้อมูลส่วนบุคคลเชิงลึกของเจ้าหน้าที่",
  "ข้อมูลสะท้อนสถานะ ณ เวลาที่ระบบตอบกลับ และอาจเปลี่ยนแปลงตามการปฏิบัติงานจริง",
  "การวิเคราะห์เชิงนโยบายควรใช้ร่วมกับรายงานภายในและเอกสารอ้างอิงทางราชการ",
];

export default function MethodologyPage() {
  return (
    <main className="min-h-screen bg-stone-50 text-stone-900">
      <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <header className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
          <p className="inline-flex rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">
            OpenGovernance Methodology
          </p>
          <h1 className="mt-3 text-2xl font-bold text-primary-700" style={{ fontFamily: "var(--font-display)" }}>
            วิธีคำนวณตัวชี้วัดธรรมาภิบาลภาครัฐ
          </h1>
          <p className="mt-2 text-sm text-stone-600 sm:text-base">
            เอกสารนี้อธิบายสูตรและแนวคิดของตัวชี้วัดที่แสดงในหน้าแดชบอร์ดสาธารณะ
            เพื่อให้ผู้ตรวจสอบและประชาชนสามารถตีความข้อมูลได้อย่างโปร่งใส
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/" className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700">
              กลับหน้า Scorecard
            </Link>
            <Link href="/login" className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
              เข้าสู่ระบบ
            </Link>
          </div>
        </header>

        <section className="mt-5 space-y-4">
          {FORMULAS.map((item) => (
            <article key={item.title} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="text-lg font-bold text-primary-700" style={{ fontFamily: "var(--font-display)" }}>
                {item.title}
              </h2>
              <p className="mt-2 rounded-xl bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-700">
                สูตร: {item.formula}
              </p>
              <p className="mt-2 text-sm text-stone-600">ความหมาย: {item.meaning}</p>
            </article>
          ))}
        </section>

        <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-lg font-bold text-primary-700" style={{ fontFamily: "var(--font-display)" }}>
            ข้อจำกัดและขอบเขตการใช้ข้อมูล
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-stone-600">
            {LIMITS.map((x) => (
              <li key={x}>• {x}</li>
            ))}
          </ul>
        </section>
      </section>
    </main>
  );
}
