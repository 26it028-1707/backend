```text
skillbridge-node-backend/
├── public/
│   └── index.html          # Existing SkillBridge UI + API connection
├── src/
│   ├── app.js              # Express routes, validation, uploads
│   ├── db.js               # SQLite schema and sample opportunity seed
│   ├── middleware.js       # JWT authentication
│   └── server.js           # Environment and HTTP server startup
├── storage/
│   ├── data/               # SQLite database created at runtime
│   └── uploads/            # Private student document storage
├── .env.example
├── .gitignore
├── API-TESTING.md
├── README.md
├── package.json
└── requests.http
```