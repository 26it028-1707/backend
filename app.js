const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');
const db = require('./db');
const {requireAuth}=require('./middleware');

const app=express();
const uploadDir=path.resolve(process.env.UPLOAD_DIR||'./storage/uploads');
fs.mkdirSync(uploadDir,{recursive:true});
app.use(helmet({crossOriginResourcePolicy:{policy:'same-site'}}));
app.use(cors({origin:process.env.CORS_ORIGIN||'http://localhost:3000'}));
app.use(express.json({limit:'1mb'}));
app.use(express.urlencoded({extended:false,limit:'1mb'}));
const authLimiter=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:true,legacyHeaders:false,message:{message:'Too many sign-in attempts. Please try again later.'}});
const allowedMimes=new Set(['application/pdf','image/png','image/jpeg','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/zip']);
const storage=multer.diskStorage({
 destination:(req,file,cb)=>cb(null,uploadDir),
 filename:(req,file,cb)=>cb(null,crypto.randomUUID())
});
const upload=multer({
 storage,limits:{fileSize:(Number(process.env.MAX_FILE_SIZE_MB)||10)*1024*1024,files:1},
 fileFilter:(req,file,cb)=>allowedMimes.has(file.mimetype)?cb(null,true):cb(new Error('File type not allowed. Upload PDF, DOC/DOCX, PNG, JPG, PPT/PPTX or ZIP.'))
});
const signToken=user=>jwt.sign({id:user.id,email:user.email,role:user.role},process.env.JWT_SECRET,{expiresIn:'7d'});
const publicUser=user=>({id:user.id,name:user.name,email:user.email,role:user.role});
const roadmap=[
 ['Strengthen database fundamentals','Learn SQL queries, relational concepts and database design.'],
 ['Learn backend development','Understand server-side programming, routing and REST APIs.'],
 ['Build a full-stack mini project','Connect a frontend interface to a backend and database.'],
 ['Prepare your portfolio & resume','Document projects, skills and achievements for applications.']
];
function ensureUserDefaults(userId){
 const count=db.prepare('SELECT COUNT(*) n FROM roadmap_items WHERE user_id=?').get(userId).n;
 if(!count){const insert=db.prepare('INSERT INTO roadmap_items(user_id,position,title,description) VALUES(?,?,?,?)');
 roadmap.forEach((r,i)=>insert.run(userId,i+1,r[0],r[1]));}
 const skills=db.prepare('SELECT COUNT(*) n FROM skill_assessments WHERE user_id=?').get(userId).n;
 if(!skills){const insert=db.prepare('INSERT INTO skill_assessments(user_id,skill,score) VALUES(?,?,?)');
 [['Programming',82],['HTML & CSS',88],['Database',61],['Backend',42],['Communication',76],['Problem solving',70]].forEach(x=>insert.run(userId,...x));}
}

app.get('/api/health',(req,res)=>res.json({status:'ok',service:'SkillBridge API',time:new Date().toISOString()}));

app.post('/api/auth/register',authLimiter,async(req,res,next)=>{
 try{
  const {name,email,password}=req.body||{};
  if(typeof name!=='string'||name.trim().length<2||name.trim().length>80)return res.status(400).json({message:'Name must be between 2 and 80 characters.'});
  if(typeof email!=='string'||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return res.status(400).json({message:'Enter a valid email address.'});
  if(typeof password!=='string'||password.length<8||password.length>72)return res.status(400).json({message:'Password must be 8–72 characters.'});
  const hash=await bcrypt.hash(password,12);
  const info=db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(name.trim(),email.trim().toLowerCase(),hash);
  const user=db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(info.lastInsertRowid);
  ensureUserDefaults(user.id);
  res.status(201).json({token:signToken(user),user:publicUser(user)});
 }catch(e){if(e.code==='SQLITE_CONSTRAINT_UNIQUE')return res.status(409).json({message:'An account with this email already exists.'});next(e);}
});
app.post('/api/auth/login',authLimiter,async(req,res,next)=>{
 try{
  const {email,password}=req.body||{};
  if(typeof email!=='string'||typeof password!=='string')return res.status(400).json({message:'Email and password are required.'});
  const user=db.prepare('SELECT * FROM users WHERE email=? COLLATE NOCASE').get(email.trim());
  if(!user||!await bcrypt.compare(password,user.password_hash))return res.status(401).json({message:'Email or password is incorrect.'});
  ensureUserDefaults(user.id);
  res.json({token:signToken(user),user:publicUser(user)});
 }catch(e){next(e);}
});
app.get('/api/auth/me',requireAuth,(req,res)=>{
 const user=db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(req.user.id);
 if(!user)return res.status(404).json({message:'Account not found.'});
 res.json({user:publicUser(user)});
});

app.get('/api/profile',requireAuth,(req,res)=>{
 const profile=db.prepare('SELECT name,email,college,department,year,graduation,interest,goal,about,updated_at FROM profiles WHERE user_id=?').get(req.user.id);
 res.json({profile:profile||null});
});
app.put('/api/profile',requireAuth,(req,res)=>{
 const allowed=['name','email','college','department','year','graduation','interest','goal','about'];
 const data={};for(const k of allowed){const v=req.body?.[k];if(v!==undefined){if(typeof v!=='string'||v.length>2000)return res.status(400).json({message:`Invalid value for ${k}.`});data[k]=v.trim();}}
 if(data.name!==undefined&&data.name.length<2)return res.status(400).json({message:'Name must contain at least 2 characters.'});
 if(data.email!==undefined&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))return res.status(400).json({message:'Enter a valid email.'});
 const current=db.prepare('SELECT * FROM profiles WHERE user_id=?').get(req.user.id)||{};
 const merged={};allowed.forEach(k=>merged[k]=data[k]??current[k]??'');
 db.prepare(`INSERT INTO profiles(user_id,${allowed.join(',')},updated_at)
 VALUES(@user_id,${allowed.map(k=>'@'+k).join(',')},CURRENT_TIMESTAMP)
 ON CONFLICT(user_id) DO UPDATE SET ${allowed.map(k=>k+'=excluded.'+k).join(',')},updated_at=CURRENT_TIMESTAMP`)
 .run({user_id:req.user.id,...merged});
 if(data.name)db.prepare('UPDATE users SET name=? WHERE id=?').run(data.name,req.user.id);
 res.json({message:'Profile saved.',profile:db.prepare('SELECT name,email,college,department,year,graduation,interest,goal,about,updated_at FROM profiles WHERE user_id=?').get(req.user.id)});
});

app.get('/api/portfolio/files',requireAuth,(req,res)=>{
 const files=db.prepare('SELECT id,category,original_name,mime_type,size,created_at FROM portfolio_items WHERE user_id=? ORDER BY created_at DESC').all(req.user.id);
 res.json({files});
});
app.post('/api/portfolio/files',requireAuth,(req,res,next)=>{
 upload.single('file')(req,res,err=>{
  if(err)return res.status(400).json({message:err.message});
  try{
   const category=req.body.category;
   if(!['resume','certificates','projects'].includes(category)){
    if(req.file)fs.unlinkSync(req.file.path);
    return res.status(400).json({message:'Category must be resume, certificates or projects.'});
   }
   if(!req.file)return res.status(400).json({message:'Choose a file to upload.'});
   if(category==='resume')db.prepare("DELETE FROM portfolio_items WHERE user_id=? AND category='resume'").run(req.user.id);
   const info=db.prepare('INSERT INTO portfolio_items(user_id,category,original_name,stored_name,mime_type,size) VALUES(?,?,?,?,?,?)')
    .run(req.user.id,category,path.basename(req.file.originalname),req.file.filename,req.file.mimetype,req.file.size);
   res.status(201).json({message:'File uploaded.',file:{id:info.lastInsertRowid,category,original_name:path.basename(req.file.originalname),size:req.file.size}});
  }catch(e){if(req.file&&fs.existsSync(req.file.path))fs.unlinkSync(req.file.path);next(e);}
 });
});
app.get('/api/portfolio/files/:id/download',requireAuth,(req,res)=>{
 const file=db.prepare('SELECT * FROM portfolio_items WHERE id=? AND user_id=?').get(Number(req.params.id),req.user.id);
 if(!file)return res.status(404).json({message:'File not found.'});
 const filePath=path.join(uploadDir,file.stored_name);
 if(!fs.existsSync(filePath))return res.status(404).json({message:'Stored file is missing.'});
 res.download(filePath,file.original_name);
});
app.delete('/api/portfolio/files/:id',requireAuth,(req,res)=>{
 const file=db.prepare('SELECT * FROM portfolio_items WHERE id=? AND user_id=?').get(Number(req.params.id),req.user.id);
 if(!file)return res.status(404).json({message:'File not found.'});
 db.prepare('DELETE FROM portfolio_items WHERE id=? AND user_id=?').run(file.id,req.user.id);
 const filePath=path.join(uploadDir,file.stored_name);if(fs.existsSync(filePath))fs.unlinkSync(filePath);
 res.json({message:'File deleted.'});
});

app.get('/api/skills',requireAuth,(req,res)=>{
 ensureUserDefaults(req.user.id);
 res.json({skills:db.prepare('SELECT skill,score,created_at FROM skill_assessments WHERE user_id=? ORDER BY id').all(req.user.id)});
});
app.put('/api/skills',requireAuth,(req,res)=>{
 const skills=req.body?.skills;
 if(!Array.isArray(skills)||skills.length>30)return res.status(400).json({message:'Provide a skills array with at most 30 items.'});
 for(const s of skills)if(typeof s.skill!=='string'||s.skill.trim().length<1||s.skill.length>80||!Number.isInteger(s.score)||s.score<0||s.score>100)return res.status(400).json({message:'Each skill needs a name and an integer score from 0 to 100.'});
 const tx=db.transaction(()=>{db.prepare('DELETE FROM skill_assessments WHERE user_id=?').run(req.user.id);const insert=db.prepare('INSERT INTO skill_assessments(user_id,skill,score) VALUES(?,?,?)');skills.forEach(s=>insert.run(req.user.id,s.skill.trim(),s.score));});
 tx();res.json({message:'Skill assessment saved.',skills});
});
app.get('/api/roadmap',requireAuth,(req,res)=>{
 ensureUserDefaults(req.user.id);
 res.json({items:db.prepare('SELECT position,title,description,completed FROM roadmap_items WHERE user_id=? ORDER BY position').all(req.user.id).map(x=>({...x,completed:!!x.completed}))});
});
app.patch('/api/roadmap/:position',requireAuth,(req,res)=>{
 const position=Number(req.params.position),completed=req.body?.completed;
 if(!Number.isInteger(position)||position<1||position>50||typeof completed!=='boolean')return res.status(400).json({message:'Provide a valid position and completed boolean.'});
 const result=db.prepare('UPDATE roadmap_items SET completed=? WHERE user_id=? AND position=?').run(completed?1:0,req.user.id,position);
 if(!result.changes)return res.status(404).json({message:'Roadmap item not found.'});
 res.json({message:'Progress saved.',position,completed});
});

app.get('/api/opportunities',(req,res)=>{
 const kind=req.query.kind;
 const rows=kind&&['internship','entry'].includes(kind)
  ?db.prepare('SELECT id,title,company,location,category,kind,description FROM opportunities WHERE is_active=1 AND kind=? ORDER BY id').all(kind)
  :db.prepare('SELECT id,title,company,location,category,kind,description FROM opportunities WHERE is_active=1 ORDER BY id').all();
 res.json({opportunities:rows});
});
app.post('/api/applications',requireAuth,(req,res)=>{
 const {opportunityId,role,company}=req.body||{};
 let title=role,employer=company,id=null;
 if(opportunityId){const opp=db.prepare('SELECT id,title,company FROM opportunities WHERE id=? AND is_active=1').get(Number(opportunityId));if(!opp)return res.status(404).json({message:'Opportunity not found.'});id=opp.id;title=opp.title;employer=opp.company;}
 if(typeof title!=='string'||!title.trim()||typeof employer!=='string'||!employer.trim())return res.status(400).json({message:'Role and company are required.'});
 try{const info=db.prepare('INSERT INTO applications(user_id,opportunity_id,role,company) VALUES(?,?,?,?)').run(req.user.id,id,title.trim(),employer.trim());res.status(201).json({message:'Application recorded.',application:{id:info.lastInsertRowid,role:title,company:employer,status:'submitted'}});}
 catch(e){if(e.code==='SQLITE_CONSTRAINT_UNIQUE')return res.status(409).json({message:'You have already applied to this role.'});throw e;}
});
app.get('/api/applications',requireAuth,(req,res)=>{
 res.json({applications:db.prepare('SELECT id,role,company,status,created_at FROM applications WHERE user_id=? ORDER BY created_at DESC').all(req.user.id)});
});

// Serve the prototype from the same origin as the API.
app.use(express.static(path.resolve(__dirname,'../public')));
app.use((req,res)=>res.status(404).json({message:'Route not found.'}));
app.use((err,req,res,next)=>{
 console.error(err);
 if(res.headersSent)return next(err);
 res.status(500).json({message:process.env.NODE_ENV==='production'?'Internal server error.':err.message||'Internal server error.'});
});
module.exports=app;
