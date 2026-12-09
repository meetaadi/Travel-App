USE psyroam;

INSERT INTO users (id,email,username,display_name,location,avatar_ref) VALUES
  (9001,'olivia.demo@psyroam.local','oliviaexplores','Olivia Rhye','Kyoto, Japan','photo-1534528741775-53994a69daeb'),
  (9002,'alex.demo@psyroam.local','alexgoesplaces','Alex Morgan','Amalfi Coast, Italy','photo-1500648767791-00dcc994a43e')
AS incoming
ON DUPLICATE KEY UPDATE display_name=incoming.display_name,location=incoming.location,avatar_ref=incoming.avatar_ref;

INSERT INTO posts (user_id,title,body,place,image_ref,tag,visibility)
SELECT 9001,'A morning that asked us to slow down.','We took the tiny lane behind the tea house and found our favorite hour of the whole trip. No map, no rush. Just the sound of the city waking up.','Kyoto, Japan','photo-1478436127897-769e1b3f0f36','Culture','public'
WHERE NOT EXISTS (SELECT 1 FROM posts WHERE user_id=9001 AND title='A morning that asked us to slow down.');

INSERT INTO posts (user_id,title,body,place,image_ref,tag,visibility)
SELECT 9002,'The path less taken, very much worth it.','Six kilometres above the coast. Pack water, wear the good shoes, leave room for a long lunch.','Amalfi Coast, Italy','photo-1533104816931-20fa691ff6ca','Outdoors','public'
WHERE NOT EXISTS (SELECT 1 FROM posts WHERE user_id=9002 AND title='The path less taken, very much worth it.');
