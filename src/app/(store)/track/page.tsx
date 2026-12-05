import type { Metadata } from "next";
import { TrackForm } from "@/components/store/TrackForm";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the status of your order with your order number and mobile number.",
  alternates: { canonical: "/track" },
};

export default function TrackPage() {
  return (
    <div className="wrap py-10 md:py-14">
      <h1 className="text-5xl italic md:text-6xl">Track your order</h1>
      <TrackForm />
    </div>
  );
}
