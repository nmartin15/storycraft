@echo off
echo ========================================
echo Starting ngrok tunnel for Story Builder
echo ========================================
echo.
echo This will create a public URL for your app
echo Make sure your server is running on port 3001 first!
echo.
echo Starting ngrok...
ngrok http 3001
pause

