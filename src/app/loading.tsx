import { Spinner } from "@/components/ui/Spinner";

// Ye Loading page route transitions ke dauran accessible centered loading indicator dikhata hai. Input: koi nahi. Output: spinner JSX.
export default function Loading() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center px-4 py-16">
      <Spinner size="lg" label="Loading page" />
    </div>
  );
}
