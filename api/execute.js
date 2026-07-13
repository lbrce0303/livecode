import { generateFrames } from '../src/engine.js';
export default function handler(req,res){ if(req.method!=='POST') return res.status(405).json({error:'POST required'}); return res.status(200).json({frames:generateFrames(req.body?.code||'')}); }
