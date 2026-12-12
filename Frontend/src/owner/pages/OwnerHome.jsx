
import OwnerSidebar from '../components/OwnerSidebar'
import OwnerDashboard from '../components/OwnerDashboard'
import { Routes, Route} from 'react-router-dom';
import OwnerArena from './OwnerArena';
import AllBooking from './AllBooking';
import ArenaReview from './ArenaReview';
import OwnerProfile from './OwnerProfile';
import Feed from '../../client/Pages/Feed';

const OwnerHome = () => {
  return (
    <div className="flex h-screen bg-gradient-to-br from-dark-blue to-accent-blue">
            {/* Sidebar */}
            <div className="w-64">
                <OwnerSidebar />
            </div>

            <div className="flex-1 overflow-auto">
                <Routes>
                    <Route path="/" element={<OwnerDashboard />} />
                    <Route path="/arena" element={< OwnerArena/>} />
                    <Route path="/bookings" element={< AllBooking/>} />
                    <Route path="/reviews" element={< ArenaReview/>} />
                    {/* <Route path="/payments" element={< PaymentArena/>} /> */}
                    <Route path="/profile" element={< OwnerProfile/>} />
                    <Route path="/feed" element={<Feed />} />

                </Routes>
            </div>
        </div>
  )
}

export default OwnerHome