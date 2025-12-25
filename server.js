const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();

// MongoDB Connection
mongoose.connect('mongodb://localhost:27017/jobportal', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

// Schemas
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['employer', 'employee'], required: true },
  phone: String,
  company: String,
  skills: String,
  createdAt: { type: Date, default: Date.now }
});

const jobSchema = new mongoose.Schema({
  title: { type: String, required: true },
  company: { type: String, required: true },
  location: { type: String, required: true },
  salary: String,
  description: { type: String, required: true },
  requirements: String,
  employerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now }
});

const applicationSchema = new mongoose.Schema({
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  employerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
  coverLetter: String,
  appliedAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Job = mongoose.model('Job', jobSchema);
const Application = mongoose.model('Application', applicationSchema);

// Middleware
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
  secret: 'jobportal-secret-key-2024',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: 'mongodb://localhost:27017/jobportal' }),
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Auth Middleware
const requireAuth = (req, res, next) => {
  if (!req.session.userId) {
    return res.redirect('/login');
  }
  next();
};

const requireRole = (role) => {
  return (req, res, next) => {
    if (req.session.role !== role) {
      return res.status(403).send('Access denied');
    }
    next();
  };
};

// Routes
app.get('/', (req, res) => {
  res.redirect('/login');
});

app.get('/login', (req, res) => {
  if (req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.render('login', { error: null });
});

app.get('/signup', (req, res) => {
  if (req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.render('signup', { error: null });
});

app.post('/signup', async (req, res) => {
  try {
    const { name, email, password, role, phone, company, skills } = req.body;
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.render('signup', { error: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      name, email, password: hashedPassword, role, phone,
      company: role === 'employer' ? company : undefined,
      skills: role === 'employee' ? skills : undefined
    });

    await user.save();
    req.session.userId = user._id;
    req.session.role = user.role;
    req.session.name = user.name;
    res.redirect('/dashboard');
  } catch (error) {
    res.render('signup', { error: 'Registration failed' });
  }
});

app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.render('login', { error: 'Invalid credentials' });
    }

    req.session.userId = user._id;
    req.session.role = user.role;
    req.session.name = user.name;
    res.redirect('/dashboard');
  } catch (error) {
    res.render('login', { error: 'Login failed' });
  }
});

app.get('/dashboard', requireAuth, async (req, res) => {
  try {
    if (req.session.role === 'employer') {
      const jobs = await Job.find({ employerId: req.session.userId });
      const applications = await Application.find({ employerId: req.session.userId })
        .populate('jobId').populate('employeeId');
      res.render('employer-dashboard', { user: req.session, jobs, applications });
    } else {
      const jobs = await Job.find().populate('employerId');
      const applications = await Application.find({ employeeId: req.session.userId })
        .populate('jobId');
      res.render('employee-dashboard', { user: req.session, jobs, applications });
    }
  } catch (error) {
    res.status(500).send('Error loading dashboard');
  }
});

app.post('/jobs', requireAuth, requireRole('employer'), async (req, res) => {
  try {
    const { title, company, location, salary, description, requirements } = req.body;
    const job = new Job({
      title, company, location, salary, description, requirements,
      employerId: req.session.userId
    });
    await job.save();
    res.redirect('/dashboard');
  } catch (error) {
    res.status(500).send('Error posting job');
  }
});

app.post('/apply/:jobId', requireAuth, requireRole('employee'), async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);
    const existing = await Application.findOne({
      jobId: req.params.jobId,
      employeeId: req.session.userId
    });
    
    if (existing) {
      return res.status(400).send('Already applied');
    }

    const application = new Application({
      jobId: req.params.jobId,
      employeeId: req.session.userId,
      employerId: job.employerId,
      coverLetter: req.body.coverLetter
    });
    await application.save();
    res.redirect('/dashboard');
  } catch (error) {
    res.status(500).send('Error applying');
  }
});

app.post('/applications/:id/:action', requireAuth, requireRole('employer'), async (req, res) => {
  try {
    const status = req.params.action === 'accept' ? 'accepted' : 'rejected';
    await Application.findByIdAndUpdate(req.params.id, { status });
    res.redirect('/dashboard');
  } catch (error) {
    res.status(500).send('Error updating application');
  }
});

app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});