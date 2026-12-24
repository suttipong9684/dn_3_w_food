export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-sm font-medium tracking-wide text-amber-700">
        ระบบสั่งอาหารล่วงหน้า
      </p>
      <h1 className="mt-4 text-4xl font-bold leading-tight text-stone-900 sm:text-5xl">
        ร้านอาหารบ้านสวน
      </h1>
      <p className="mt-4 max-w-md text-lg leading-relaxed text-stone-600">
        เรากำลังเตรียมเมนูและระบบสั่งอาหารแบบรับที่ร้านให้พร้อมใช้งาน
        โปรดกลับมาใหม่อีกครั้ง
      </p>
    </main>
  );
}
