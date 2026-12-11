const express = require('express');
const router = express.Router();
const {createWorkerProfile, getMyProfile,updateWorkerProfile,deleteWorkerProfile, getWorker,getWorkerbyId, uploadWorkerProfileImage, deleteWorkerProfileImage} = require('../controllers/workerController');
const {protect, authorize} = require('../middleware/authMiddleware');
const {uploadSingleImage} = require('../middleware/upload');

//Create the route
router.post('/', protect, authorize('worker'), uploadSingleImage, createWorkerProfile);
router.get('/myprofile', protect, authorize('worker'), getMyProfile);
router.put('/myprofile', protect, authorize('worker'), updateWorkerProfile);
router.delete('/myprofile', protect, authorize('worker'), deleteWorkerProfile);
router.post('/upload-image', protect, authorize('worker'), uploadSingleImage, uploadWorkerProfileImage);
router.delete('/delete-image', protect, authorize('worker'), deleteWorkerProfileImage);
router.get('/', getWorker);
router.get('/:id', getWorkerbyId);

module.exports = router;