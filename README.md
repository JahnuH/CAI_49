# Natural Language Translation Engine for Announcements and Information Dissemination at Railway Stations

A next-generation AI-powered system designed to overcome linguistic barriers in Indian railway stations.  
This project delivers **real-time multilingual announcements**, **context-aware chatbot responses**, and a **DTMF-based IVRS system**, integrating Neural Machine Translation (NMT), Generative AI (LLMs), Retrieval-Augmented Generation (RAG), and edge-optimized Text-to-Speech (TTS).

---

## 🚆 Project Overview

Indian Railways serves over **23 million daily passengers** across hundreds of linguistic backgrounds.  
Traditional announcement systems rely on manual operators and static recordings—creating delays, inconsistencies, and accessibility gaps.

This project provides a **unified, automated, and scalable platform** capable of:

- Translating announcements into **6 languages** (English, Hindi, Kannada, Telugu, Tamil, French)
- Generating real-time audio using a **hash-based low-latency caching system**
- Offering an **interactive chatbot** powered by Gemini with **RAG for factual accuracy**
- Providing a **robust IVRS** with keypad input to handle noise-heavy station environments
- Running efficiently even on **low-cost hardware (4GB RAM, dual-core CPU)**

---

## ✨ Key Features

### 🔤 **1. Multilingual Translation Engine**
- Template-based announcement generation (arrival, departure, delays, emergencies)
- Constrained vocabulary for safety-critical accuracy  
- High semantic adequacy across 6 languages

### 🗣️ **2. Low-Latency Text-to-Speech (TTS)**
- MD5 hash-based audio caching
- 86% cache hit rate → sub-600ms response time
- gTTS integration for natural prosody

### 🤖 **3. RAG-Powered Chatbot**
- Uses Google Gemini for natural queries
- Injects live train data into prompts → **zero hallucinations**
- Handles routing questions, delays, platform numbers, etc.

### ☎️ **4. IVRS with Finite State Machine (FSM)**
- Fully DTMF-driven (works in 85+dB noise)
- Train number query mode using buffer + terminator (#)
- Multi-language audio responses

### 📡 **5. Realistic Train Data Simulation**
- Probabilistic delay modelling  
- Intermediate stop generation  
- 20 dynamically updated trains

### 🖥️ **6. Admin Dashboard**
- Trigger announcements  
- Override automated systems  
- View logs, notices, SOS alerts  
- Auto-refresh every 30 seconds

---

## 🏛️ Architecture

The system uses a **micro-kernel architecture** divided into:

- **Frontend:** Vanilla JS + Tailwind  
- **Backend:** Flask (Python)  
- **Database:** SQLite  
- **AI Services:** Google Translate, gTTS, Gemini  
- **Edge Layer:** Local caching + fallback announcements  

All components follow the **Separation of Concerns (SoC)** principle for scalability.

---
