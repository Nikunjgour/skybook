import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getFlightById } from "@/lib/mock-data";
import { FlightDetails } from "@/components/flights/FlightDetails";
import { BookingForm } from "@/components/bookings/BookingForm";

interface FlightDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ passengers?: string }>;
}

// Ye FlightDetailPage server component selected flight ki details aur booking form dikhata hai
export default async function FlightDetailPage({
  params,
  searchParams,
}: FlightDetailPageProps) {
  const { id } = await params;
  const resolvedSearch = await searchParams;
  const flight = getFlightById(id);

  if (!flight) {
    notFound();
  }

  const passengersRaw = Number(resolvedSearch.passengers);
  const initialSeats =
    Number.isFinite(passengersRaw) && passengersRaw >= 1
      ? Math.floor(passengersRaw)
      : 1;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          href="/flights"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-sky-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Flights
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FlightDetails flight={flight} />
        </div>
        <div className="lg:col-span-5">
          <BookingForm flight={flight} initialSeats={initialSeats} />
        </div>
      </div>
    </div>
  );
}
