const express=require('express'), mongoose=require('mongoose'), multer=require('multer');
const path=require('path'), fs=require('fs'), client=require('prom-client');
const app=express(), PORT=process.env.PORT||3001, MONGO_URI=process.env.MONGO_URI||'';
const uploadDir=path.join(__dirname,'uploads'); fs.mkdirSync(uploadDir,{recursive:true});
app.use(express.json()); app.use(express.static(path.join(__dirname,'public')));
const upload=multer({dest:uploadDir,limits:{fileSize:8*1024*1024},fileFilter:(_r,f,cb)=>/^image\/(jpeg|png|webp)$/.test(f.mimetype)?cb(null,true):cb(new Error('Upload JPG, PNG or WEBP.'))});
const registry=new client.Registry(); client.collectDefaultMetrics({register:registry,prefix:'pawvision_'});
const reqs=new client.Counter({name:'pawvision_http_requests_total',help:'HTTP requests',labelNames:['method','route','status'],registers:[registry]});
const preds=new client.Counter({name:'pawvision_predictions_total',help:'Classification results',labelNames:['label'],registers:[registry]});
app.use((req,res,next)=>{res.on('finish',()=>reqs.inc({method:req.method,route:req.path,status:String(res.statusCode)}));next();});
let Prediction;
if(MONGO_URI){Prediction=mongoose.model('Prediction',new mongoose.Schema({filename:String,label:String,confidence:Number,createdAt:{type:Date,default:Date.now}}));mongoose.connect(MONGO_URI).then(()=>console.log('MongoDB connected')).catch(e=>console.error(e.message));}
app.get('/health',(_q,s)=>s.json({status:'ok',app:process.env.APP_NAME||'PawVision',version:process.env.APP_VERSION||'dev'}));
app.get('/api/metrics',async(_q,s)=>{s.set('Content-Type',registry.contentType);s.end(await registry.metrics());});
app.get('/api/history',async(_q,s)=>{if(!Prediction||mongoose.connection.readyState!==1)return s.json({items:[]});s.json({items:await Prediction.find().sort({createdAt:-1}).limit(8).lean()});});
app.post('/api/classifications',upload.single('image'),async(q,s)=>{
 if(!q.file)return s.status(400).json({error:'Choose an image first.'});
 const {label,confidence}=q.body;
 if(!['Cat','Dog','Other'].includes(label)||!Number.isFinite(Number(confidence))){fs.unlink(q.file.path,()=>{});return s.status(400).json({error:'Valid browser model result required.'});}
 const row={filename:q.file.originalname,label,confidence:Number(confidence),createdAt:new Date()};preds.inc({label});
 if(Prediction&&mongoose.connection.readyState===1){try{await Prediction.create(row);}catch(e){console.error(e.message);}}
 fs.unlink(q.file.path,()=>{});s.status(201).json({result:row});
});
app.post('/api/maintenance/cleanup',async(_q,s)=>{let deleted=0;if(Prediction&&mongoose.connection.readyState===1){const r=await Prediction.deleteMany({createdAt:{$lt:new Date(Date.now()-30*86400000)}});deleted=r.deletedCount||0;}s.json({status:'completed',deleted});});
app.get('*',(_q,s)=>s.sendFile(path.join(__dirname,'public','index.html')));
app.use((e,_q,s,_n)=>s.status(400).json({error:e.message||'Request failed'}));
if(require.main===module)app.listen(PORT,'0.0.0.0',()=>console.log(`PawVision listening on ${PORT}`));
module.exports=app;
