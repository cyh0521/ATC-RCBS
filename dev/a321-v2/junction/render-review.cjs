process.env.A321_REVIEW_OUT=require('node:path').join(__dirname,'generated');
process.env.A321_REVIEW_PAGE='/dev/a321-v2/junction/review.html';process.env.A321_REVIEW_HEIGHT='2750';require('../render-review.cjs');

