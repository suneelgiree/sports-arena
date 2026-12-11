const Review = require("../model/review");
const Arena = require("../model/Arena");
const User = require("../model/User")
const Booking = require("../model/booking");
const { escapeRegex, clampInt } = require("../utils/helpers");
const { normalizeTime, slotMoment, nowInTz } = require("../utils/time")




const createReview = async (req, res) => {
  try {
    const { comment, rating } = req.body;
    const arenaId = req.params.id;
    const userId = req.user._id; // Assuming user ID from auth middleware

    // Validate arena existence
    const arena = await Arena.findById(arenaId);
    if (!arena) {
      return res.status(404).json({ message: "Arena not found" });
    }

    // Validate rating
    if (!rating) {
      return res.status(400).json({ message: "Rating is required" });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        message: "Rating must be an integer between 1 and 5",
      });
    }

    // Validate comment (if provided)
    if (comment && typeof comment !== "string") {
      return res.status(400).json({ message: "Comment must be a string" });
    }
    if (comment && comment.length > 500) {
      return res.status(400).json({
        message: "Comment cannot exceed 500 characters",
      });
    }

    // Check for completed booking
const userBookings = await Booking.find({
  user: userId,
  arena: arenaId,
  status: { $in: ["completed", "upcoming"] },
});
const now = nowInTz();
const completedBooking = userBookings.find((b) => {
  const end = normalizeTime(b.endTime);
  return end && slotMoment(b.bookingDate, end).isSameOrBefore(now);
});
    if (!completedBooking) {
      return res.status(403).json({
        message: "You can only review an arena after your booked time has finished",
      });
    }

    // Check for existing review
    const existingReview = await Review.findOne({
      user: userId,
      arena: arenaId,
    });
    if (existingReview) {
      return res.status(400).json({
        message: "You have already reviewed this arena",
      });
    }

    // Create review
    const review = new Review({
      comment: comment || undefined, // Ensure empty string is not saved
      rating,
      arena: arenaId,
      user: userId,
    });

    await review.save();

    // Populate user details
    await review.populate("user", "FirstName LastName");


    res.status(201).json(review);
  } catch (error) {
    console.error("Error creating review:", error);
    res.status(400).json({
      message: "Failed to create review",
      error: error.message,
    });
  }
};
// Get all reviews for a arena
const getArenaReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ arena: req.params.id }).populate("user", "FirstName LastName");
    res.status(200).json(reviews);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};



const getReviewsForOwner = async (req, res) => {
  try {
    const ownerId = req.user._id;
    console.log('Owner ID:', ownerId);

    const {
      search = '',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 5,
    } = req.query;

    const parsedLimit = clampInt(limit, 1, 100, 5);
    const parsedPage = clampInt(page, 1, 100000, 1);

    // Find all arenas owned by this owner
    const ownerArenas = await Arena.find({ createdBy: ownerId }).select('_id name');
    console.log('Owner Arenas:', ownerArenas);

    if (ownerArenas.length === 0) {
      return res.status(404).json({ message: 'No arenas found for this owner.' });
    }

    const arenaIds = ownerArenas.map((arena) => arena._id);

    // Build query
    let query = { arena: { $in: arenaIds } };

    if (search) {
      // Search for arenas by name
      const matchedArenas = await Arena.find({
        _id: { $in: arenaIds },
        name: { $regex: escapeRegex(search), $options: 'i' },
      }).select('_id');

      const matchedArenaIds = matchedArenas.map((arena) => arena._id);

      if (matchedArenaIds.length > 0) {
        query.arena = { $in: matchedArenaIds };
      } else {
        // If no arenas match search, return empty immediately
        return res.status(404).json({ message: 'No matching arenas found for the search term.' });
      }
    }

    // Sort setup
    const validSortFields = ['createdAt', 'rating'];
    const finalSortBy = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const sortOptions = {};
    sortOptions[finalSortBy] = sortOrder === 'asc' ? 1 : -1;

    // Total count for pagination
    const totalReviews = await Review.countDocuments(query);

    // Fetch reviews with pagination
    const reviews = await Review.find(query)
      .populate('arena', 'name location')
      .populate('user', 'FirstName LastName')
      .select('arena user comment rating createdAt')
      .sort(sortOptions)
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit);

    console.log('Reviews fetched:', reviews.length);

    if (reviews.length === 0 && totalReviews === 0) {
      return res.status(404).json({ message: 'No reviews found for the arenas of this owner.' });
    }

    res.status(200).json({
      reviews,
      pagination: {
        totalReviews,
        currentPage: parsedPage,
        totalPages: Math.ceil(totalReviews / parsedLimit),
        limit: parsedLimit,
      },
    });
  } catch (error) {
    console.error('Error fetching reviews for owner:', error.message);
    res.status(500).json({ message: 'Server error' });
  }
};






const getAllReviewsForAdmin = async (req, res) => {
  try {
    const {
      search = '',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 5,
    } = req.query;

    const parsedLimit = clampInt(limit, 1, 100, 5);
    const parsedPage = clampInt(page, 1, 100000, 1);

    // Build query
    let query = {};

    let userIds = null;
    let arenaIds = null;
    if (search) {
      // Search for users by FirstName or LastName
      const userQuery = {
        $or: [
          { FirstName: { $regex: escapeRegex(search), $options: 'i' } },
          { LastName: { $regex: escapeRegex(search), $options: 'i' } },
        ],
      };
      const users = await User.find(userQuery).select('_id');
      userIds = users.map((user) => user._id);

      // Search for arenas by name
      const arenaQuery = {
        name: { $regex: escapeRegex(search), $options: 'i' },
      };
      const arenas = await Arena.find(arenaQuery).select('_id');
      arenaIds = arenas.map((arena) => arena._id);

      // Combine search conditions
      query.$or = [
        ...(arenaIds.length > 0 ? [{ arena: { $in: arenaIds } }] : []),
        ...(userIds.length > 0 ? [{ user: { $in: userIds } }] : []),
      ];
    }

    // Sort setup
    const validSortFields = ['createdAt', 'rating'];
    const finalSortBy = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const sortOptions = {};
    sortOptions[finalSortBy] = sortOrder === 'asc' ? 1 : -1;

    // Total count for pagination
    const totalReviews = await Review.countDocuments(query);

    // Fetch reviews with pagination
    const reviews = await Review.find(query)
      .populate('arena', 'name location')
      .populate('user', 'FirstName LastName')
      .select('arena user comment rating createdAt')
      .sort(sortOptions)
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit);

    console.log('Reviews fetched:', reviews.length);

    if (reviews.length === 0 && totalReviews === 0) {
      return res.status(404).json({ message: 'No reviews found.' });
    }

    res.status(200).json({
      reviews,
      pagination: {
        totalReviews,
        currentPage: parsedPage,
        totalPages: Math.ceil(totalReviews / parsedLimit),
        limit: parsedLimit,
      },
    });
  } catch (error) {
    console.error('Error fetching all reviews for admin:', error.message);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { createReview, getArenaReviews, getReviewsForOwner, getAllReviewsForAdmin, }