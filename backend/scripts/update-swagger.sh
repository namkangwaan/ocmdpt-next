#!/bin/bash

# oCMD Platform - Swagger Documentation Update Script
# This script regenerates Swagger/OpenAPI documentation from Go annotations

set -e

echo "🔄 Updating Swagger API Documentation..."
echo ""

# Check if swag is installed
if ! command -v swag &> /dev/null; then
    echo "❌ swag command not found!"
    echo "📦 Installing swaggo/swag..."
    go install github.com/swaggo/swag/cmd/swag@latest
    echo "✅ swag installed successfully"
    echo ""
fi

# Navigate to backend directory
cd "$(dirname "$0")/.."

echo "📁 Current directory: $(pwd)"
echo ""

# Generate Swagger docs
echo "🔨 Generating Swagger documentation..."
swag init

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Swagger documentation generated successfully!"
    echo ""
    echo "📄 Generated files:"
    echo "   - docs/swagger.json"
    echo "   - docs/swagger.yaml"
    echo "   - docs/docs.go"
    echo ""
    echo "🌐 View documentation at:"
    echo "   http://localhost:8090/swagger/index.html"
    echo ""
    echo "📊 API Statistics:"
    
    # Count endpoints
    ENDPOINT_COUNT=$(grep -c '"paths":' docs/swagger.json || echo "0")
    echo "   - Total endpoints: $ENDPOINT_COUNT"
    
    # Count definitions
    DEF_COUNT=$(grep -c '"definitions":' docs/swagger.json || echo "0")
    echo "   - Total definitions: $DEF_COUNT"
    
    echo ""
    echo "✨ Done!"
else
    echo ""
    echo "❌ Failed to generate Swagger documentation"
    echo "Please check for syntax errors in Go annotations"
    exit 1
fi
