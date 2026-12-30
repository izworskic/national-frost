const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('Task previews describe the published garden tool without changing its destination', () => {
  const slugs = ["cover-plants-tonight"];
  for (const slug of slugs) {
    const path = '/national-tools/frost/'+slug+'/';
    const page = fs.readFileSync('public'+path+'index.html','utf8');
    assert.ok(page.includes('rel="canonical" href="https://chrisizworski.com'+path+'"'),slug);
    for (const field of ['image', 'image:alt']) {
      const read = key => Array.from(page.matchAll(new RegExp('(?:property|name)="'+key+':'+field+'" content="([^"]+)"','g')),m=>m[1]);
      assert.equal(read('og').length,1,slug);
      assert.deepEqual(read('og'),read('twitter'),slug);
    }
    assert.equal(page.split('href="https://chrisizworski.com/tools/feed.xml"').length,2);
  }
});
