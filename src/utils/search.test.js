const { filterProviders } = require('./search.js')
const providers = require('../data/mockProviders.cjs').default

function assertEqual(a, b, msg) {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
        console.error('FAIL:', msg, a, b)
        process.exitCode = 1
    } else {
        console.log('OK:', msg)
    }
}


assertEqual(
    filterProviders(providers, { query: 'pediatrics' }).map(p => p.name),
    ['Eastside Pediatrics'],
    'finds pediatrics by specialty'
)


assertEqual(
    filterProviders(providers, { location: 'san antonio' }).map(p => p.name),
    ['Community Mental Health'],
    'finds by city'
)


assertEqual(
    filterProviders(providers, { query: 'ob/gyn', location: 'houston' }).map(p => p.name),
    ['Uptown OB/GYN'],
    'finds by query and city'
)


assertEqual(
    filterProviders(providers, { customConditions: ['diabetes'] }).map(p => p.name),
    ['Downtown Health Clinic'],
    'finds providers by custom condition'
)

console.log('Tests complete')
