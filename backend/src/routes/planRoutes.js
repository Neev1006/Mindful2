const express = require('express');
const router = express.Router();
const { generatePlan, updatePlanItem, getPlan } = require('../controllers/planController');
const authMiddleware = require('../middleware/auth.middleware');

// Protect all Code Grind routes with JWT middleware
router.use(authMiddleware);
router.post("/generate", generatePlan);
router.patch("/item/:id", updatePlanItem);
router.get("/", getPlan);

module.exports = router;