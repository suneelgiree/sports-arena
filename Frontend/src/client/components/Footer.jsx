import { APP_NAME, SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_DISPLAY, SUPPORT_ADDRESS } from "../../config/app";
import { Link } from "react-router-dom";
import { IMG } from "../../config/images";
import { FaMapMarkerAlt, FaPhone, FaEnvelope } from "react-icons/fa";
import { motion } from "framer-motion";

const Footer = () => {
  return (
    <footer className="bg-slate-950 border-t border-slate-800/50 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=%2260%22 height=%2260%22 viewBox=%220 0 60 60%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg fill=%22none%22 fill-rule=%22evenodd%22%3E%3Cg fill=%22%23ffffff%22 fill-opacity=%220.1%22%3E%3Ccircle cx=%2230%22 cy=%2230%22 r=%221%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')]"></div>
      </div>

      <div className="container mx-auto max-w-screen-xl px-6 lg:px-8 py-16 relative">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          {/* Brand Section */}
          <motion.div 
            className="lg:col-span-2 space-y-6"
            initial={{ opacity: 0, y: 20 }}
            viewport={{ once: true }} whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div>
              <div className="mb-4 flex items-center gap-3">
                <img src={IMG.logo} alt="" className="h-10 w-10" />
                <h2 className="font-bold text-3xl text-transparent bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text">
                  {APP_NAME}
                </h2>
              </div>
              <p className="text-slate-400 text-base leading-relaxed max-w-md">
                Your premier destination for finding and booking cricksal and futsal arenas – and for finding a team to play against. We connect players with top-quality facilities across the region.
              </p>
            </div>
            
          </motion.div>

          {/* Quick Links */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            viewport={{ once: true }} whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <h3 className="font-semibold text-xl text-white mb-6">
              Quick Links
            </h3>
            <ul className="space-y-4">
              {[
                { to: "/arenas", label: "Find Arenas" },
                { to: "/feed", label: "Find a Game" },
                { to: "/mybooking", label: "My Bookings" },
                { to: "/about", label: "About Us" },
                { to: "/contact", label: "Contact" }
              ].map((link, index) => (
                <li key={index}>
                  <Link
                    to={link.to}
                    className="text-slate-400 hover:text-blue-400 transition-colors duration-300 flex items-center group"
                  >
                    <span className="w-2 h-2 bg-blue-500 rounded-full mr-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Contact Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            viewport={{ once: true }} whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <h3 className="font-semibold text-xl text-white mb-6">
              Contact Us
            </h3>
            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FaMapMarkerAlt className="text-white text-sm" />
                </div>
                <div>
                  <p className="text-white font-medium mb-1">Address</p>
                  <p className="text-slate-400 text-sm leading-relaxed">
                    {SUPPORT_ADDRESS[0]}<br />
                    {SUPPORT_ADDRESS[1]}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-gradient-to-r from-green-600 to-green-700 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FaPhone className="text-white text-sm" />
                </div>
                <div>
                  <p className="text-white font-medium mb-1">Phone</p>
                  <a 
                    href={`tel:+977${SUPPORT_PHONE}`} 
                    className="text-slate-400 hover:text-green-400 transition-colors duration-300 text-sm"
                  >
                    {SUPPORT_PHONE_DISPLAY}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-gradient-to-r from-purple-600 to-purple-700 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FaEnvelope className="text-white text-sm" />
                </div>
                <div>
                  <p className="text-white font-medium mb-1">Email</p>
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="text-slate-400 hover:text-purple-400 transition-colors duration-300 text-sm break-all"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Section */}
        <motion.div
          className="mt-16 pt-8 border-t border-slate-800/50"
          initial={{ opacity: 0 }}
          viewport={{ once: true }} whileInView={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
        >
          <div className="flex flex-col-reverse items-center gap-3 md:flex-row md:justify-between">
            <p className="text-center text-sm text-gray-400 md:text-left">
              © {new Date().getFullYear()} {APP_NAME}. All rights reserved.
            </p>
            <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-6 text-sm">
              <Link to="/privacy" className="inline-flex min-h-[44px] items-center text-gray-300 transition-colors hover:text-white">Privacy Policy</Link>
              <Link to="/terms" className="inline-flex min-h-[44px] items-center text-gray-300 transition-colors hover:text-white">Terms of Service</Link>
            </nav>
          </div>
        </motion.div>
      </div>
    </footer>
  );
};

export default Footer;