import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/chatter';
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: true
    });
    console.log(`[Chatter] MongoDB Cluster Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.warn(`[Chatter] MongoDB Connection Warning: ${error.message}`);
    console.warn(`[Chatter] Please ensure MONGODB_URI in backend/.env is set to your MongoDB Cluster URI.`);
    return null;
  }
}

export default mongoose;
