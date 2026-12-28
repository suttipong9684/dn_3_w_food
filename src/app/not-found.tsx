import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-sm font-semibold text-amber-700">404</p>
      <h1 className="mt-2 text-2xl font-bold text-stone-900">
        ไม่พบหน้าที่คุณต้องการ
      </h1>
      <p className="mt-2 text-stone-600">
        ไม่พบคำสั่งซื้อหรือหน้าที่คุณกำลังค้นหา
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
      >
        กลับไปที่หน้าเมนู
      </Link>
    </main>
  );
}
