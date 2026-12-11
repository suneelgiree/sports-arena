import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { FaMapMarkerAlt, FaStar, FaEye } from "react-icons/fa";
import { motion } from "framer-motion";
// import Footer from "../components/Footer";
import Hero from "../components/Hero";
import { API_BASE_URL, getImageUrl } from "../../config/api";
import SportBadge from "../components/SportBadge";

const Home = () => {
  const [arenas, setArenas] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchArenas = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/arena`);
        if (response.status === 200) {
          setArenas(response.data.arenas);
        }
      } catch (error) {
        console.error("Error fetching arenas:", error);
      }
    };

    fetchArenas();
  }, []);

  // Helper function to render rating display
  const renderRating = (avgRating, reviewCount) => {
    if (reviewCount === 0 || avgRating === "No ratings") {
      return (
        <div className="flex items-center text-sm text-slate-400">
          <FaStar className="text-gray-500 mr-1" />
          <span className="font-medium">No ratings</span>
          <span className="text-slate-600 ml-1">(0 reviews)</span>
        </div>
      );
    }

    return (
      <div className="flex items-center text-sm text-slate-400">
        <FaStar className="text-yellow-400 mr-1" />
        <span className="font-medium">{avgRating}</span>
        <span className="text-slate-600 ml-1">({reviewCount} review{reviewCount !== 1 ? 's' : ''})</span>
      </div>
    );
  };

  return (
    <div className="bg-gradient-to-r from-black from-10% via-slate-950 via-50% to-blue-950 to-100% min-h-screen">
      <Hero />
      
      {/* Featured Arenas */}
      <div className="container mx-auto max-w-screen-xl px-3 lg:px-6 py-16">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <motion.h2 
            className="text-4xl md:text-6xl font-bold text-white mb-6"
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            Featured{" "}
            <span className="text-transparent bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text">
              Arenas
            </span>
          </motion.h2>
          <motion.p 
            className="text-slate-400 text-lg max-w-2xl mx-auto leading-relaxed"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            Cricksal, futsal and more – discover premium arenas in your area with instant booking.
          </motion.p>
        </motion.div>

        <div className="grid gap-8 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {arenas.length > 0 ? (
            arenas.map((arena, index) => (
              <motion.div
                key={arena._id}
                className="bg-slate-900/50 backdrop-blur-sm border border-slate-700/50 rounded-xl overflow-hidden hover:bg-slate-800/60 hover:border-blue-600/30 transition-all duration-300 cursor-pointer group shadow-lg hover:shadow-blue-900/20"
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ scale: 1.02, y: -5 }}
                onClick={() => navigate(`/arena/${arena._id}`)}
              >
                {/* Image Section */}
                <div className="relative w-full h-56 bg-slate-800 overflow-hidden">
                  {arena.images?.length > 0 ? (
                    <img
                      src={getImageUrl(arena.images[0])}
                      alt={arena.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                      <span className="text-slate-500 text-sm font-medium">No Image Available</span>
                    </div>
                  )}
                  
                  {/* Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent opacity-60"></div>
                  
                  {/* Sport Badge */}
                  <SportBadge sport={arena.sport} className="absolute top-4 left-4" />

                  {/* Price Badge */}
                  <div className="absolute top-4 right-4">
                    <span className="bg-gradient-to-r from-blue-600 to-blue-700 text-white text-sm font-bold px-4 py-2 rounded-full shadow-lg border border-blue-500/30">
                      Rs {arena.pricePerHour || "1000"}/hr
                    </span>
                  </div>

                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-slate-900/80 opacity-0 group-hover:opacity-100 transition-all duration-500 flex items-center justify-center">
                    <motion.button
                      className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white px-6 py-3 rounded-lg font-semibold transition-all duration-300 flex items-center gap-2 shadow-lg border border-blue-500/30"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      initial={{ scale: 0.8, opacity: 0 }}
                      whileInView={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.3 }}
                    >
                      <FaEye className="text-lg" /> View Details
                    </motion.button>
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-6 space-y-4">
                  {/* Name & Location */}
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-white group-hover:text-blue-400 transition-colors duration-300">
                      {arena.name}
                    </h3>
                    <p className="text-sm text-slate-500 flex items-center">
                      <FaMapMarkerAlt className="text-blue-400 mr-2" /> 
                      {arena.location || "Unknown City"}
                    </p>
                  </div>

                  {/* Ratings & Reviews - Using actual data */}
                  <div className="flex justify-between items-center">
                    {renderRating(arena.avgRating, arena.reviewCount)}
                    <motion.button
                      className="text-blue-400 hover:text-blue-300 font-semibold text-sm flex items-center gap-1"
                      whileHover={{ scale: 1.05, x: 5 }}
                      transition={{ duration: 0.2 }}
                      onClick={(e) => {
                        e.stopPropagation(); // Prevent card click when button is clicked
                        navigate(`/arena/${arena._id}`);
                      }}
                    >
                      Book Now →
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="col-span-full text-center py-16">
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6 }}
                className="text-slate-500 space-y-6"
              >
                <div className="text-6xl mb-4">🏟️</div>
                <p className="text-xl mb-6">No arenas available at the moment.</p>
                <motion.button
                  className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white px-8 py-4 rounded-lg font-semibold transition-all duration-300 shadow-lg border border-blue-500/30"
                  onClick={() => navigate("/arenas")}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  Explore Arenas
                </motion.button>
              </motion.div>
            </div>
          )}
        </div>

        {/* View All Button */}
        {arenas.length > 0 && (
          <motion.div
            className="text-center mt-16"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
          >
            <motion.button
              className="bg-transparent border-2 border-blue-500/60 text-blue-300 hover:bg-gradient-to-r hover:from-blue-600/20 hover:to-blue-800/20 hover:text-white px-10 py-4 rounded-lg font-semibold transition-all duration-300 backdrop-blur-sm"
              onClick={() => navigate("/arenas")}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              View All Arenas
            </motion.button>
          </motion.div>
        )}
      </div>
      
      {/* Opponent finding call-to-action */}
      <div className="container mx-auto max-w-screen-xl px-3 lg:px-6 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-emerald-900/40 to-blue-900/40 p-8 md:p-12 text-center"
        >
          <h3 className="text-3xl md:text-4xl font-bold text-white mb-3">Booked a court but no opponent?</h3>
          <p className="text-slate-300 max-w-2xl mx-auto mb-8">
            Post your booking, let other teams ask to play you – or browse open matches and challenge a team near you.
          </p>
          <button
            onClick={() => navigate("/opponents")}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-8 py-4 rounded-lg font-semibold transition-all duration-300 shadow-lg"
          >
            Find an Opponent
          </button>
        </motion.div>
      </div>
      {/* <Footer /> */}
    </div>
  );
};

export default Home;