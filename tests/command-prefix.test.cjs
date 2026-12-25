const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs');
const P=require('../command-prefix.js'),B=require('../bot-policy.js');
test('all visible commands use the saved prefix, without modifying ordinary questions or URL parameters',()=>{
  for(const prefix of ['!','!!','$','++','.','@']){
    const text='Try ?help · (?ranks) → ?election · ?vote Alice. https://example.test/?help=1 Is this right?unknown';
    assert.equal(P.display(text,prefix),'Try '+prefix+'help · ('+prefix+'ranks) → '+prefix+'election · '+prefix+'vote Alice. https://example.test/?help=1 Is this right?unknown');
    for(const cmd of ['ranks','career','event','challenge','leaderboard','election','campaign','vote Alice'])assert.equal(B.command(prefix+cmd,prefix),'?'+cmd);
    assert.equal(B.command('hello '+prefix+'ranks',prefix),null);
    if(prefix!=='?')assert.equal(B.command('?ranks',prefix),null);
    for(const guide of [B.guide,B.publicGuide,B.recruitment('NewSecretSociety')]){
      const pages=B.pages(guide,prefix);assert.ok(pages.every(p=>B.bytes(p)<=B.LIMIT));
      assert.ok(pages.every(p=>!/\?\w+/.test(p)));
    }
  }
});
test('popup alone edits the prefix; operator sidebar only shows it read-only',()=>{
  const read=f=>fs.readFileSync(require.resolve('../'+f),'utf8');
  assert.match(read('popup.html'),/id="prefix"/);
  assert.doesNotMatch(read('operator.html'),/<input[^>]*id="prefix"/);
  assert.doesNotMatch(read('sidebar.js'),/localStorage\.setItem\(['"]dayzview\.gamePrefix/);
  assert.match(read('sidepanel.js'),/Power:\['star'/);
  assert.doesNotMatch(read('dock.js'),/label: '(Hustle|Work|Look)'/);
});
