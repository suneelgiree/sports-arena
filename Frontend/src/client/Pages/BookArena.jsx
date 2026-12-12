


import { useState, useEffect } from "react";
import { FaCalendarAlt, FaClock, FaCheckCircle, FaExclamationCircle, FaMapMarkerAlt, FaStar, FaTimesCircle } from "react-icons/fa";
import axios from "axios";
import { useParams, useNavigate } from "react-router-dom";
import { ToastContainer, toast } from 'react-toastify';
import { format } from 'date-fns';
import { motion } from "framer-motion";
import { API_BASE_URL, getImageUrl } from "../../config/api";
import DateStrip from "../components/DateStrip";

// today in the browser's own time zone (toISOString would give the UTC date)
const todayLocal = () => format(new Date(), "yyyy-MM-dd");

const BookArena = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedStartTime, setSelectedStartTime] = useState("");
  const [selectedEndTime, setSelectedEndTime] = useState("");
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [arena, setArena] = useState(null);
  const [availableTimes, setAvailableTimes] = useState([]);
  const [fetchingSlots, setFetchingSlots] = useState(false);
  const [fetchError, setFetchError] = useState(null);

  useEffect(() => {
    const fetchArenaDetails = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/arena/${id}`);
        if (response.status === 200) {
          setArena(response.data);
        }
      } catch (error) {
        console.error("Error fetching arena details:", error);
      }
    };

    fetchArenaDetails();
  }, [id]);

  // Show today's slots straight away instead of an empty box
  useEffect(() => {
    const today = todayLocal();
    setSelectedDate(today);
    fetchAvailableSlots(today);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchAvailableSlots = async (date) => {
    setFetchingSlots(true);
    setFetchError(null);

    try {
      const response = await axios.get(`${API_BASE_URL}/api/available-slots`, {
        params: {
          arena: id,
          bookingDate: date,
        }
      });

      setAvailableTimes(response.data.slots);
    } catch (error) {
      setFetchError("Failed to fetch available slots. Please try again.");
      console.error("Error fetching available slots:", error);
    } finally {
      setFetchingSlots(false);
    }
  };

  const handleDateChange = (e) => {
    const inputDate = e.target.value;
    setBookingConfirmed(false);
    setSelectedStartTime("");
    setSelectedEndTime("");

    // The browser fires a change for every typed digit of the year (0002, 0020, 0202 ...).
    // Keep what was typed, but only check / load slots once the date is complete.
    if (!inputDate) {
      setSelectedDate("");
      setAvailableTimes([]);
      return;
    }
    if (Number(inputDate.slice(0, 4)) < 2000) {
      setSelectedDate(inputDate);
      return;
    }

    const today = todayLocal();
    if (inputDate < today) {
      setSelectedDate(today);
      toast.error("You cannot select a past date.");
      fetchAvailableSlots(today);
    } else {
      setSelectedDate(inputDate);
      fetchAvailableSlots(inputDate);
    }
  };

  const handleRowClick = (start) => {
    const end = `${String(parseInt(start.split(":")[0]) + 1).padStart(2, "0")}:00`;
    setSelectedStartTime(start);
    setSelectedEndTime(end);
    setBookingConfirmed(false);
  };

  const calculateTotalAmount = () => {
    if (!arena || !selectedStartTime || !selectedEndTime) return 0;
    return arena.pricePerHour;
  };

  const handleBookingConfirmation = async () => {
    if (!selectedDate || !selectedStartTime || !selectedEndTime) {
      toast.error("Please select a date and time.");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("You must be logged in to book an arena.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/book/${id}`,
        {
          arena: id,
          bookingDate: selectedDate,
          startTime: selectedStartTime,
          endTime: selectedEndTime,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setBookingConfirmed(true);

      // Update the available slots immediately after booking
      setAvailableTimes((prevSlots) =>
        prevSlots.map((slot) =>
          slot.startTime === selectedStartTime ? { ...slot, status: "booked" } : slot
        )
      );

      console.log(response);
      toast.success('Booking confirmed! You can now look for an opponent from My Bookings.');
      
      setTimeout(() => {
        navigate('/mybooking');
      }, 2000);

    } catch (err) {
      if (err.response?.status === 400) {
        setError(err.response.data.message);
        toast.error(err.response.data.message);
      } else if (err.response?.status === 401) {
        setError("Unauthorized: Please log in to proceed.");
        toast.error("Unauthorized: Please log in to proceed.");
        localStorage.removeItem("token");
        setTimeout(() => navigate("/login"), 2000);
      } else {
        setError("Failed to create booking.");
        toast.error("Failed to create booking.");
      }
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return format(new Date(dateString), "dd/MM/yyyy");
  };

  if (!arena) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-black to-blue-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading arena details...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-black to-blue-900 flex items-center justify-center p-4">
      <ToastContainer />
      <div className="container mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full bg-black/40 backdrop-blur-lg rounded-2xl shadow-2xl border border-blue-900/30 flex flex-col lg:flex-row overflow-hidden"
        >
          {/* Left Side: Calendar and Available Schedule */}
          <div className="w-full lg:w-1/2 p-8 border-r border-blue-900/30">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-center mb-8"
            >
              <h2 className="text-3xl font-bold text-blue-400 mb-2">Book Your Slot</h2>
              <p className="text-gray-300">Select your preferred date and time</p>
            </motion.div>

            {/* Date Selection */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mb-6"
            >
              <label className="block text-gray-300 text-sm mb-2">
                <FaCalendarAlt className="inline mr-2 text-blue-400" />
                Select Date
              </label>
              <DateStrip value={selectedDate} onChange={(d) => handleDateChange({ target: { value: d } })} />
            </motion.div>

            {/* Time Slot Selection */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mb-6"
            >
              <label className="block text-gray-300 text-sm mb-2">
                <FaClock className="inline mr-2 text-blue-400" />
                Available Time Slots
              </label>
              
              {!selectedDate && (
                <p className="text-gray-400 text-sm py-4">Choose a date above to see the available time slots.</p>
              )}
              {selectedDate && (
                <>
                  {fetchingSlots ? (
                    <div className="flex justify-center items-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                    </div>
                  ) : (
                    <div className="bg-black/30 rounded-lg border border-blue-900/50 overflow-hidden">
                      {availableTimes.length === 0 && !fetchError && (
                        <p className="p-4 text-center text-gray-400">No time slots are set up for this arena on this date.</p>
                      )}
                      {availableTimes.length > 0 && availableTimes.every((x) => x.status !== "available") && (
                        <p className="p-3 text-center text-amber-300 text-sm bg-amber-900/20">
                          No free slots left on this date – please pick another day.
                        </p>
                      )}
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="bg-blue-900/30 text-blue-400">
                              <th className="px-4 py-3 text-left text-sm font-medium">Time</th>
                              <th className="px-4 py-3 text-left text-sm font-medium">Price</th>
                              <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {availableTimes.map((slot, index) => (
                              <tr
                                key={index}
                                className={`border-t border-blue-900/30 cursor-pointer hover:bg-blue-900/20 transition-colors ${
                                  selectedStartTime === slot.startTime ? 'bg-blue-900/40' : ''
                                }`}
                                onClick={() => slot.status === "available" && handleRowClick(slot.startTime)}
                              >
                                <td className="px-4 py-3 text-gray-300">
                                  {slot.startTime} - {slot.endTime}
                                </td>
                                <td className="px-4 py-3 text-gray-300">
                                  Rs{arena.pricePerHour}
                                </td>
                                <td className="px-4 py-3">
                                  {slot.status === "available" ? (
                                    <span className="inline-flex items-center gap-2 text-green-400 text-sm">
                                      <FaCheckCircle /> Available
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-2 text-red-400 text-sm">
                                      <FaTimesCircle /> {slot.reason === "past" ? "Time passed" : "Booked"}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  
                  {fetchError && (
                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="mt-4 bg-red-900/30 border border-red-800/30 text-red-300 p-4 rounded-lg"
                    >
                      <FaExclamationCircle className="inline mr-2" />
                      {fetchError}
                    </motion.div>
                  )}
                </>
              )}
            </motion.div>
          </div>

          {/* Right Side: Booking Details */}
          <div className="w-full lg:w-1/2 p-8">
            {/* Arena Details */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="mb-8"
            >
              <h3 className="text-2xl font-bold text-blue-400 mb-4">Booking Details</h3>
              <div className="bg-black/30 rounded-lg border border-blue-900/50 p-6">
                <div className="flex items-center gap-4 mb-4">
                  {arena.images?.length > 0 && (
                    <img
                      src={getImageUrl(arena.images[0])}
                      alt={arena.name}
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                  )}
                  <div>
                    <h4 className="text-xl font-semibold text-white">{arena.name}</h4>
                    <p className="text-gray-300 flex items-center text-sm">
                      <FaMapMarkerAlt className="mr-2 text-blue-400" />
                      {arena.location || "Unknown City"}
                    </p>
                    <div className="flex items-center text-sm text-gray-300 mt-1">
                      <FaStar className="text-yellow-400 mr-1" />
                      {arena.avgRating && arena.avgRating !== "No ratings" ? (
                        `${arena.avgRating} (${arena.reviewCount || 0} reviews)`
                      ) : (
                        "No reviews yet"
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Selected Slot Info */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mb-6"
            >
              <h4 className="text-lg font-medium text-gray-300 mb-3">Selected Slot</h4>
              <div className="bg-black/30 rounded-lg border border-blue-900/50 p-4 space-y-2">
                <p className="text-gray-300">
                  <span className="text-blue-400">Date:</span>{" "}
                  <span className="text-white font-medium">
                    {selectedDate ? formatDate(selectedDate) : "Not selected"}
                  </span>
                </p>
                <p className="text-gray-300">
                  <span className="text-blue-400">Time:</span>{" "}
                  <span className="text-white font-medium">
                    {selectedStartTime && selectedEndTime
                      ? `${selectedStartTime} - ${selectedEndTime}`
                      : "Not selected"}
                  </span>
                </p>
              </div>
            </motion.div>

            {/* Total Amount */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="mb-8"
            >
              <h4 className="text-lg font-medium text-gray-300 mb-3">Total Amount</h4>
              <div className="bg-black/30 rounded-lg border border-blue-900/50 p-4">
                <p className="text-2xl font-bold text-blue-400">
                  Rs{calculateTotalAmount()}
                </p>
              </div>
            </motion.div>

            {/* Confirm Booking Button */}
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleBookingConfirmation}
              className="w-full bg-blue-700 text-white py-3 rounded-lg font-semibold hover:bg-blue-600 transition-all duration-300 shadow-lg shadow-blue-900/50 hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              disabled={loading || !selectedDate || !selectedStartTime}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Booking...
                </span>
              ) : (
                <>
                  <FaCheckCircle />
                  Confirm Booking
                </>
              )}
            </motion.button>

            {/* Success Message */}
            {bookingConfirmed && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 bg-green-900/30 border border-green-800/30 text-green-300 p-4 rounded-lg flex items-center gap-2"
              >
                <FaCheckCircle className="text-green-400" />
                Booking confirmed successfully! Redirecting to your bookings...
              </motion.div>
            )}

            {/* Error Message */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 bg-red-900/30 border border-red-800/30 text-red-300 p-4 rounded-lg flex items-center gap-2"
              >
                <FaExclamationCircle className="text-red-400" />
                {error}
              </motion.div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default BookArena;
