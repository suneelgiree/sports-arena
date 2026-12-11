const User = require('../model/User');
const Arena = require('../model/Arena');
const { removeArena } = require('./arena');
const { escapeRegex, clampInt } = require('../utils/helpers');


const getAllUserForAdmin = async (req, res) => {
  try {
    // Ensure the logged-in user is an admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admins only.' });
    }

    // Parse query parameters
    const {
      search = '',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 5,
      role = '', // Add role query parameter
    } = req.query;

    const parsedPage = clampInt(page, 1, 100000, 1);
    const parsedLimit = clampInt(limit, 1, 100, 5);

    // Validate sort field
    const allowedSortFields = ['createdAt']; // Only allow sorting by createdAt
    const finalSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const sortObject = { [finalSortBy]: sortOrder === 'asc' ? 1 : -1 };

    // Build query
    let query = { role: { $ne: 'admin' } };

    // Filter by role if provided
    if (role && ['user', 'owner'].includes(role)) {
      query.role = role;
    }

    if (search) {
      // Search for users by FirstName or LastName only
      query.$or = [
        { FirstName: { $regex: escapeRegex(search), $options: 'i' } },
        { LastName: { $regex: escapeRegex(search), $options: 'i' } },
      ];
    }

    // Count total users for pagination
    const totalUsers = await User.countDocuments(query);

    // Fetch users
    const users = await User.find(query)
      .select('-password')
      .sort(sortObject)
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit);

    if (!users.length && totalUsers === 0) {
      return res.status(404).json({ message: 'No users found.' });
    }

    // Return users with pagination
    res.status(200).json({
      users,
      pagination: {
        totalUsers,
        currentPage: parsedPage,
        totalPages: Math.ceil(totalUsers / parsedLimit),
        limit: parsedLimit,
      },
    });
  } catch (error) {
    console.error('Error fetching users:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};


const getAllArenasForAdmin = async (req, res) => {
  try {
    // Ensure the logged-in user is an admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admins only.' });
    }

    // Parse query parameters
    const page = clampInt(req.query.page, 1, 100000, 1);
    const limit = 5; // Fixed page limit
    const skip = (page - 1) * limit;

    const search = escapeRegex(req.query.search?.trim() || '');

    // Step 1: Search arenas by name or location
    const arenas = await Arena.find({
      $or: [
        { name: { $regex: escapeRegex(search), $options: 'i' } },
        { location: { $regex: escapeRegex(search), $options: 'i' } }
      ]
    })
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'FirstName LastName Email');

    // Step 2: Count total arenas for pagination
    const totalArenas = await Arena.countDocuments({
      $or: [
        { name: { $regex: escapeRegex(search), $options: 'i' } },
        { location: { $regex: escapeRegex(search), $options: 'i' } }
      ]
    });

    if (!arenas.length) {
      return res.status(404).json({ message: 'No arenas found matching the search.' });
    }

    // Return arenas with pagination
    res.status(200).json({
      arenas,
      pagination: {
        currentPage: page,
        pageSize: limit,
        totalItems: totalArenas,
        totalPages: Math.ceil(totalArenas / limit),
      }
    });
  } catch (error) {
    console.error('Error fetching arenas:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Controller to delete a arena
const deleteArenaByAdmin = async (req, res) => {
  try {
    // Ensure the logged-in user is an admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admins only.' });
    }

    const { arenaId } = req.params;

    // Check if arena exists
    const arena = await Arena.findById(arenaId);
    if (!arena) {
      return res.status(404).json({ message: 'Arena not found.' });
    }

    if (await removeArena(arena._id, res)) {
      res.status(200).json({ message: 'Arena deleted successfully.' });
    }
  } catch (error) {
    console.error('Error deleting arena:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};



module.exports = {
  
  getAllArenasForAdmin,
  deleteArenaByAdmin,

  getAllUserForAdmin
  
};
