import { APP_NAME } from "../../config/app";
import { Link } from "react-router-dom";
import Footer from "../components/Footer";
import { motion } from "framer-motion";
import { Users, Target } from "lucide-react";

const About = () => {
  return (
    <div className="bg-slate-950 min-h-screen">
      {/* Hero Section */}
      <section
        className="relative bg-cover bg-center h-[70vh] flex items-center justify-center overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(15, 23, 42, 0.9) 0%, rgba(30, 58, 138, 0.8) 50%, rgba(15, 23, 42, 0.9) 100%), url('/images/about-hero.svg')`,
        }}
      >
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-900/30 via-transparent to-blue-900/30"></div>
          {/* Animated particles */}
          {[...Array(12)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 bg-blue-400 rounded-full opacity-30"
              style={{
                top: `${20 + Math.random() * 60}%`,
                left: `${10 + Math.random() * 80}%`,
              }}
              animate={{
                y: [-10, 10, -10],
                opacity: [0.3, 0.7, 0.3],
              }}
              transition={{
                duration: 4 + Math.random() * 2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          ))}
        </div>
        
        <motion.div 
          className="text-center px-6 relative z-10 max-w-4xl mx-auto"
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <motion.h1 
            className="text-5xl md:text-7xl font-bold text-white mb-8 leading-tight"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            About{" "}
            <span className="text-transparent bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text">
              {APP_NAME}
            </span>
          </motion.h1>
          <motion.p 
            className="text-xl md:text-2xl text-gray-300 max-w-3xl mx-auto leading-relaxed"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            Revolutionizing how players discover, book, and play at premium cricksal and futsal arenas – and find opponents to play against.
          </motion.p>
        </motion.div>
      </section>

      {/* Story Section */}
      <section className="py-20 bg-slate-900/50">
        <div className="container mx-auto px-6 lg:px-8 max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              viewport={{ once: true }} whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="space-y-8"
            >
              <div>
                <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
                  Our <span className="text-transparent bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text">Story</span>
                </h2>
                <p className="text-gray-300 text-lg leading-relaxed mb-6">
                  Born from a passion for sport and the frustration of finding quality courts and a team to play against, {APP_NAME} was created to bridge the gap between players, teams and premium facilities.
                </p>
                <p className="text-gray-400 leading-relaxed">
                  We believe every player deserves access to world-class facilities without the hassle of endless phone calls and uncertainty. Our platform connects you with verified arenas for cricksal, futsal and more sports to come – and helps you line up a match once you have booked.
                </p>
              </div>
              
              <div className="grid grid-cols-2 gap-6">
                <div className="text-center p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
                  <div className="text-lg font-bold text-blue-300 mb-1">Instant booking</div>
                  <div className="text-sm text-gray-300">Pick an hour, get a confirmation</div>
                </div>
                <div className="text-center p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
                  <div className="text-lg font-bold text-cyan-300 mb-1">Find a team</div>
                  <div className="text-sm text-gray-300">Post a game and let teams reply</div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              viewport={{ once: true }} whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="relative"
            >
              <div className="relative rounded-2xl overflow-hidden shadow-2xl">
                <div className="grid grid-cols-2 gap-2 bg-slate-900 p-2">
                  <img src="/images/arena-futsal.svg" alt="Futsal court" className="h-80 w-full rounded-xl object-cover" loading="lazy" />
                  <img src="/images/arena-cricksal.svg" alt="Cricksal pitch" className="h-80 w-full rounded-xl object-cover" loading="lazy" />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent"></div>
              </div>
              
              {/* Floating stats card */}
              <motion.div
                className="absolute -bottom-6 left-3 sm:-left-8 bg-slate-800/90 backdrop-blur-sm border border-slate-700/50 rounded-xl p-6 shadow-xl"
                initial={{ opacity: 0, y: 20 }}
                viewport={{ once: true }} whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-lg flex items-center justify-center">
                    <Users className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <div className="text-lg font-bold text-white">Cricksal &amp; Futsal</div>
                    <div className="text-sm text-gray-300">More sports coming</div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>



      {/* Call to Action Section */}
      <section className="py-20 bg-gradient-to-r from-blue-900 via-blue-800 to-slate-900 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg width=%2260%22 height=%2260%22 viewBox=%220 0 60 60%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cg fill=%22none%22 fill-rule=%22evenodd%22%3E%3Cg fill=%22%23ffffff%22 fill-opacity=%220.05%22%3E%3Ccircle cx=%2230%22 cy=%2230%22 r=%221%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')] opacity-50"></div>
        </div>
        
        <motion.div 
          className="container mx-auto px-6 lg:px-8 text-center relative z-10 max-w-4xl"
          initial={{ opacity: 0, y: 50 }}
          viewport={{ once: true }} whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-8">
            Ready to Play at the <span className="text-transparent bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text">Best Courts</span>?
          </h2>
          <p className="text-xl text-blue-100 mb-12 max-w-3xl mx-auto leading-relaxed">
            Join players who have already discovered the easiest way to book premium arenas and find opponents. Your next great game is just a click away.
          </p>
          
          <div className="flex flex-col sm:flex-row justify-center gap-6">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                to="/arenas"
                className="inline-flex items-center gap-2 bg-white text-blue-700 py-4 px-8 rounded-xl shadow-xl text-lg font-semibold hover:bg-gray-100 transition-all duration-300 border-2 border-transparent hover:border-blue-200"
              >
                Find Courts Now
                <Target className="w-5 h-5" />
              </Link>
            </motion.div>
            
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 bg-transparent border-2 border-white text-white py-4 px-8 rounded-xl text-lg font-semibold hover:bg-white hover:text-blue-700 transition-all duration-300"
              >
                Join Community
                <Users className="w-5 h-5" />
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </section>
      
      <Footer />
    </div>
  );
};

export default About;