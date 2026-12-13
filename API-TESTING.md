# Quick API test

Start the server, then test in Postman or Thunder Client.

1. `GET http://localhost:3000/api/health`
2. `POST http://localhost:3000/api/auth/register`
   JSON body: `{"name":"Test Student","email":"test@example.com","password":"testing-pass-123"}`
3. Copy the returned token.
4. Add header `Authorization: Bearer TOKEN` and call `GET http://localhost:3000/api/profile`.
5. Call `PUT http://localhost:3000/api/profile` with a JSON profile.
6. Call `GET http://localhost:3000/api/roadmap`.
7. Call `PATCH http://localhost:3000/api/roadmap/1` with `{"completed":true}`.
8. Call `GET http://localhost:3000/api/opportunities`.
