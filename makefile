MAKEFLAGS += -j2
.PHONY: dev server client install

# Start the Express server and the Vite client together
dev: server client

server:
	cd server && node server.js

client:
	cd client && npm run dev

# Install dependencies in both folders
install:
	cd server && npm install
	cd client && npm install
