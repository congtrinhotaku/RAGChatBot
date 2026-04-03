const express = require("express");
const ragController = require("../controllers/ragController");

const router = express.Router();

router.post("/query", ragController.query);

module.exports = router;
