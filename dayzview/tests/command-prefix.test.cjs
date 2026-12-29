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
test('shared custom/native/relay parser recognizes every listed verb and supports long arguments and multi-character prefixes',()=>{
  for(const prefix of ['!','!!','?','$','++'])for(const verb of P.words){
    const parsed=P.parse('  '+prefix+verb.toUpperCase()+'  Sample Name  ',prefix,{relay:true});
    assert.equal(parsed?.wire,'?'+verb+' Sample Name');
    assert.equal(B.command(prefix+verb+' Sample Name',prefix),parsed.wire);
    if(verb!=='more')assert.equal(P.parse(prefix+verb+' Sample Name',prefix).wire,parsed.wire);
  }
  const value='!upgrade grip '+ 'a'.repeat(60);
  assert.equal(P.parse(value,'!').arg,'grip '+'a'.repeat(60));
  for(const value of ['hello !help','!helpful','?help','!','!help'+ 'x'.repeat(200)])assert.equal(P.parse(value,'!'),null);
  assert.equal(P.parse('!more','!'),null);
});

test('chat command guessing excludes other games without swallowing ordinary currency or mentions',()=>{
  const p=require('../command-prefix.js');
  for(const text of ['?hunt','!hustle','$hustle','/roll','++go 2','~newgame Bob'])assert.equal(p.commandLike(text,'$'),true,text);
  for(const text of ['$50 please','! hello','@alice hello','#music','https://example.test','just talking'])assert.equal(p.commandLike(text,'$'),false,text);
  assert.deepEqual(p.ignoreNames('Bot, bot, Another\nBOT2'),['bot','another','bot2']);
  assert.equal(p.ignored(['bot'],'BOT','someone'),true);
});

test('own-prefix unknown attempts can be sent for usage but other prefixes and ordinary text stay native',()=>{
  assert.equal(P.attempt('$gigg 33','$').wire,'?gigg 33');
  assert.equal(B.command('$gigg 33','$',true),'?gigg 33');
  for(const line of ['!gigg 33','$50','hello $gigg','$ hi','$$gigg'])assert.equal(P.attempt(line,'$'),null);
});
