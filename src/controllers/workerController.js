const Worker = require('../models/Worker');
const cloudinary = require('../config/cloudinary');
const {Readable} = require('stream');

const parseSkills = (skills) => {
    if (Array.isArray(skills)) {
        return skills.map((skill) => String(skill).trim()).filter(Boolean);
    }

    if (typeof skills !== 'string') {
        return [];
    }

    const trimmed = skills.trim();
    if (!trimmed) {
        return [];
    }

    try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
            return parsed.map((skill) => String(skill).trim()).filter(Boolean);
        }
    } catch (error) {
        // Skills may also arrive as a comma-separated string.
    }

    return trimmed.split(',').map((skill) => skill.trim()).filter(Boolean);
};

const parseAvailability = (value) => {
    if (value === undefined || value === null || String(value).trim() === '') {
        return undefined;
    }

    const normalized = String(value).trim().toLowerCase();
    if (['true', '1', 'yes', 'available'].includes(normalized)) {
        return true;
    }
    if (['false', '0', 'no', 'unavailable'].includes(normalized)) {
        return false;
    }

    return undefined;
};

const uploadToCloudinary = (buffer) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: 'rojgaar/workers',
                transformation: [
                    {
                        width: 500,
                        height: 500,
                        crop: 'fill'
                    },
                    {
                        quality: 'auto',
                        fetch_format: 'auto'
                    }
                ]
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }
                resolve(result);
            }
        );

        Readable.from(buffer).pipe(uploadStream);
    });
};

const createWorkerProfile = async (req, res) => {
 let uploadedPublicId = null;

 try{
    const {
        category,
        experience,
        skills,
        city,
        state,
        hourlyRate,
        bio,
        availability
    } = req.body || {};
    const userId = req.user._id;

    //Check if Profile Already Exists
    const existingProfile = await Worker.findOne({user: userId});
    if(existingProfile){
        return res.status(400).json({
            success: false,
            message: "Worker profile already exists."
        });
    }
  
    //Validate required fields
    if(!category || !city || !state || hourlyRate === undefined || hourlyRate === ''){
        return res.status(400).json({
            success: false,
            message: "Please fill all required fields."
        });
    }

    const profileImage = {
        url: '',
        publicId: ''
    };

    if (req.file) {
        const result = await uploadToCloudinary(req.file.buffer);
        uploadedPublicId = result.public_id;
        profileImage.url = result.secure_url;
        profileImage.publicId = result.public_id;
    }

    const workerData = {
        user: userId,
        category,
        experience: experience === undefined || experience === '' ? 0 : experience,
        skills: parseSkills(skills),
        city,
        state,
        hourlyRate,
        bio: bio || '',
        profileImage
    };

    const parsedAvailability = parseAvailability(availability);
    if (parsedAvailability !== undefined) {
        workerData.availability = parsedAvailability;
    }

    const worker = await Worker.create(workerData);
    return res.status(201).json({
        success: true,
        message: "Worker profile created successfully.",
        data: worker
    })
 } catch(error) {
    console.error(error);

    if (uploadedPublicId) {
        try {
            await cloudinary.uploader.destroy(uploadedPublicId);
        } catch (deleteError) {
            console.error('Uploaded image cleanup failed', deleteError);
        }
    }

    if (error.name === 'ValidationError' || error.name === 'CastError') {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    return res.status(500).json({
        success: false,
        message: "Internal Server Error",
        error: error.message
    });
 }
};

const getMyProfile = async(req,res) =>{
    try{
         const userId = await req.user._id;
         const worker = await Worker.findOne({user:userId}).populate(
            'user',
            'name email phone role'
         );

         if(!worker){
            return res.status(404).json({
                success: false,
                message: "Worker Profile not found."
            });
         }
         return res.status(200).json({
            success: true,
            message: "Worker Profile fetched successfully",
            data: worker
         });


    } catch(error){
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
}

const updateWorkerProfile  = async(req,res) =>{
    try{
       const userId = await req.user._id;
        const {
            category,
            experience,
            skills,
            city,
            state,
            hourlyRate,
            availability,
            bio,
            profileImage
        } = req.body;
        const updateData = {};
        
        if (category !== undefined) updateData.category = category;
        if (experience !== undefined) updateData.experience = experience;
        if (skills !== undefined) updateData.skills = parseSkills(skills);
        if (city !== undefined) updateData.city = city;
        if (state !== undefined) updateData.state = state;
        if (hourlyRate !== undefined && hourlyRate !== '') updateData.hourlyRate = hourlyRate;
        const parsedAvailability = parseAvailability(availability);
        if (parsedAvailability !== undefined) updateData.availability = parsedAvailability;
        if (bio !== undefined) updateData.bio = bio;
        // if (profileImage !== undefined) updateData.profileImage = profileImage;
        
        const updatedWorker = await Worker.findOneAndUpdate(
            {user:userId},
            updateData,
            {
                new:true,
                runValidators: true
            }
        );
        if(!updatedWorker){
            return res.status(402).json({
                success: false,
                message: "Worker not found"
            });
        }
        return res.status(200).json({
            success: true,
            message: "Worker Profile updated successfully.",
            data: updatedWorker
        });
    } catch(error) {
         console.error(error);
       return res.status(500).json({
        success: false,
        message: "Internal Server Error",
        error: error.message
       });
    }
}

const deleteWorkerProfile = async (req, res) =>{
    try{
        const userId = await req.user._id;
        const deletedWorker = await Worker.findOneAndDelete({user: userId});

        if(!deletedWorker){
            return res.status(404).json({
                success: false,
                message: "Worker not found.",
            });
        }
        return res.status(200).json({
            success: true,
            message: "Worker Profile deleted successfully."
        })

    } catch(error){
        return res.status(500).json({
            success: false,
            message: "Internal Server Error.",
            error: error.message
        });
    }
}

const getWorker = async (req, res) =>{
     try{
         const {
             category,
             city,
             state,
             skills
         } = req.query;

         const filter = {};
        if (category) filter.category = category;
        if (city) filter.city = city;
        if (state) filter.state = state;
        if (skills) filter.skills = skills;

        const workers = await Worker.find(filter)
        .populate(
            'user',
            'name email phone'
        );

        return res.status(200).json({
            success: true,
            count: workers.length,
            data: workers
        });

     } catch(error){
         return res.status(500).json({
            success: false,
            message: "Internal Server Error.",
            error: error.message
        });
     }
}

const getWorkerbyId = async (req, res) => {
    try{
        const worker = await Worker.findById(req.params.id).populate('user', 'name email phone');
        if(!worker){
            return res.status(404).json({
                success: false,
                message: "Worker not found."
            })
        }
        return res.status(200).json({
            success: true,
            message: "Worker fetched successfully.",
            data: worker
        });
    } catch(error){
        return res.status(500).json({
            success: false,
            message: "Internal Server Error.",
            error: error.message
        });
    }
}
const uploadWorkerProfileImage = async (req, res) =>{
    try{
        if(!req.file){
            return res.status(400).json({
                success: false,
                message: 'Please select an image.'
            });
        }
        const userId = req.user._id;

        const worker = await Worker.findOne({user: userId});

        if(!worker){
            return res.status(404).json({
                success: false,
                message: 'Worker profile not found.'
            });
        }

        const result = await uploadToCloudinary(req.file.buffer);
        const oldPublicId = worker.profileImage?.publicId;

        worker.profileImage = {
            url: result.secure_url,
            publicId: result.public_id
        };
        await worker.save();

        if(oldPublicId){
            try{
                await cloudinary.uploader.destroy(oldPublicId);
            } catch (deleteError){
                console.error('Old image deletion failed', deleteError);
            }
        }
        return res.status(200).json({
            success: true,
            message: 'Worker profile image uploaded successfully',
            data: worker.profileImage
        });
    } catch (error){
        return res.status(500).json({
            success: false,
            message: 'Unable to upload image'
        });
    }
};
const deleteWorkerProfileImage = async (req, res) =>{
    try{
        const userId = req.user._id;
        const worker = await Worker.findOne({user: userId});

        if(!worker){
            return res.status(404).json({
                success: false,
                message: 'Worker profile not found.'
            });
        }
        const publicId = worker.profileImage.publicId;
        if(!publicId){
            return res.status(400).json({
               success: false,
               message: 'No profile image found.'
            });
        }
        await cloudinary.uploader.destroy(publicId);

        worker.profileImage = {
            url: '',
            publicId: ''
        };

        await worker.save();
        return res.status(200).json({
            success: true,
            message: 'Profile image deleted successfully.'
        });
    } catch (error){
        return res.status(500).json({
            success: false,
            message: 'Unable to delete profile image'
        });
    }
};
module.exports = {
    deleteWorkerProfileImage,
    uploadWorkerProfileImage,
    createWorkerProfile,
    getMyProfile,
    updateWorkerProfile,
    deleteWorkerProfile,
    getWorker,
    getWorkerbyId
}