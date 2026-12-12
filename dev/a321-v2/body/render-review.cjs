process.env.A321_REVIEW_OUT=require('./body-lib.cjs').out;
process.env.A321_REVIEW_PAGE='/dev/a321-v2/body/review.html';
process.env.A321_REVIEW_HEIGHT='2750';
require('../render-review.cjs');
