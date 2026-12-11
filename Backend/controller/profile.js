// controllers/userController.js
const User = require("../model/User");
const { saveImage } = require("../utils/upload");
const bcrypt = require("bcrypt");


const getUserProfile = async (req, res) => {
    try {
      const user = await User.findById(req.user._id).select("-password"); // Exclude password
      if (!user) {
        return res.status(404).send({ msg: "User not found" });
      }
      
      res.status(200).send({ user });
    } catch (error) {
      console.error(error);
      res.status(500).send({ msg: "Internal Server Error", error: error.message });
    }
  };
// Controller to upload the user profile image
const uploadUserProfileImage = async (req, res) => {
  try {
    if (!req.files || !req.files.image) {
      return res.status(400).send({ msg: "Image is required" });
    }

    const imageName = await saveImage(req.files.image);

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).send({ msg: "User not found" });
    }
    user.profileImage = imageName;
    await user.save({ validateBeforeSave: false }); 

    res.status(200).send({ msg: "Profile image uploaded", profileImage: imageName });
  } catch (error) {
    console.error(error);
    res.status(error.status || 500).send({ msg: error.status ? error.message : "Internal Server Error" });
  }
};

// Controller to update user profile details
const updateUserProfile = async (req, res) => {
    const { FirstName, LastName, phoneNumber, address, password, Email } = req.body;
  
    try {
      const user = await User.findById(req.user._id);
      if (!user) {
        return res.status(404).send({ msg: "User not found" });
      }
  
      // Update password if provided
      if (password) {
        const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10);
        user.password = await bcrypt.hash(password, salt);
      }
  
      // Update other fields
      user.FirstName = FirstName || user.FirstName;
      user.LastName = LastName || user.LastName;
      user.phoneNumber = phoneNumber || user.phoneNumber;
      user.address = address || user.address;
      user.Email = Email || user.Email; 
  
      await user.save();
  
      const safeUser = user.toObject();
      delete safeUser.password;
      res.status(200).send({ msg: "User profile updated", user: safeUser });
    } catch (error) {
      console.error(error);
      res.status(500).send({ msg: "Internal Server Error", error: error.message });
    }
  };
  


module.exports = {
  uploadUserProfileImage,
  updateUserProfile,
  getUserProfile
};
