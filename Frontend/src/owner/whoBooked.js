// Who is behind a booking? Players book online; owners can add phone / own-use / blocked hours.
export const whoBooked = (b) => {
  const src = b.source || "app";
  if (src === "block") return { name: "Blocked", detail: b.note || "Closed", tag: "Blocked" };
  if (src === "own") return { name: b.customerName || "Owner (own use)", detail: b.note || "", tag: "Own use" };
  if (src === "phone") return { name: b.customerName || "Phone booking", detail: b.customerPhone || "", tag: "Phone / walk-in" };
  return {
    name: b.user ? `${b.user.FirstName} ${b.user.LastName}` : "N/A",
    detail: b.user?.phoneNumber || b.user?.Email || "",
    tag: "Online",
  };
};
// Blocked hours are not "bookings" for statistics
export const isRealBooking = (b) => (b.source || "app") !== "block";
