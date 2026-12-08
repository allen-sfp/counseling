"use strict";const t=require("../api/business.js");exports.track=function(e,a={},s=""){t.growthApi.track({eventName:e,page:s,payload:a}).catch(()=>{})};
