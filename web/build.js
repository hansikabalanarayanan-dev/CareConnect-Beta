// Prepares the web page's data. Run: node web/build.js   Then put the web/ folder on any static host.
const fs = require('fs'), path = require('path')
const rows = require('../backend/src/listings').build().map(({ npi, ...p }) => p)
fs.writeFileSync(path.join(__dirname, 'listings.json'), '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n')
fs.copyFileSync(path.join(__dirname, '..', 'shared', 'finder.js'), path.join(__dirname, 'finder.js'))
console.log(rows.length, 'listings written')
