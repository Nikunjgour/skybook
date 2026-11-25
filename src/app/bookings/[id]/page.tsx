import { notFound } from "next/navigation";
import { getBookingById } from "@/lib/mock-data";
import { TicketView } from "@/components/bookings/TicketView";

interface BookingDetailPageProps {
  params: Promise<{ id: string }>;
}

// Ye BookingDetailPage server component selected booking ka e-ticket view render karta hai
export default async function BookingDetailPage({
  params,
}: BookingDetailPageProps) {
  const { id } = await params;
  const result = getBookingById(id);

  if (!result) {
    notFound();
  }

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <TicketView booking={result.booking} flight={result.flight} />
    </div>
  );
}
