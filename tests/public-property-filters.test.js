import test from 'node:test';
import assert from 'node:assert/strict';
import { publicLocalities, publicCategories, isRentalListing } from '../src/utils/publicPropertyFilters.js';
import { matchesAdvancedFilters } from '../src/utils/propertySearch.js';

test('duplicate locality options merge and every original spelling still matches', () => {
 const values = ['dashela','Dashela',' Dashela ', 'New c g road Chandkheda','New c.g road Chandkheda','Vaisnodevi','Vaishnodevi'];
 const options=publicLocalities(values);
 assert.equal(options.length,3);
 for (const value of values) assert.ok(options.some(areaWise=>matchesAdvancedFilters({location:value},{areaWise})));
 assert.ok(!matchesAdvancedFilters({location:'Dhanap'},{areaWise:'Dashela'}));
});
test('public category options exclude new demo from inventory and master data', () => {
 assert.deepEqual(publicCategories(['Residential','new demo'],[' New   Demo ','Commercial']), ['Commercial','Residential']);
});
test('rentals cannot leak into sale or new-project results and pre-leased sales stay sale', () => {
 assert.equal(isRentalListing({dealType:'Lease', listingType:'rent',title:'3 B H K Apartment for Rent',priceUnit:'Per Month',isNewProject:true}),true);
 assert.equal(isRentalListing({title:'Apartment',priceUnit:'Per Month'}),true);
 assert.equal(isRentalListing({listingType:'sale',title:'Pre-leased office',isPreLeased:true}),false);
 assert.equal(isRentalListing({dealType:'Investment',listingType:'sale'}),false);
 assert.equal(isRentalListing({title:'Plot for sale'}),false);
});
