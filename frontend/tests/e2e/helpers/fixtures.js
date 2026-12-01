const at = '2026-01-10T03:00:00.000Z'
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

export const USER_ID = uuid(1)

export const profile = (role) => ({
  id: uuid(2), email: `${role}@temple.edu`, full_name: `Test ${role}`, role,
  bio: null, avatar_url: null, email_digest: false, created_at: at,
})

const club = (n, name, extra = {}) => ({
  id: uuid(100 + n), slug: name.toLowerCase().replaceAll(' ', '-'), name, handle: name.toLowerCase().replaceAll(' ', ''),
  category: 'Arts & culture', color: 'plum', mark: '✳', description: `${name} description`, followers: 3, members: 2,
  meeting: 'Fridays', location: 'TUJ', following: false, canPost: false, orgType: 'club', membershipStatus: null, ...extra,
})

export const campus = () => {
  const clubs = [club(1, 'Film Society', { following: true }), club(2, 'Hiking Club')]
  return {
    clubs,
    events: [{
      id: uuid(200), slug: 'movie-night', club: clubs[0].id, title: 'Movie night', type: 'Screening',
      startsAt: '2027-02-01T09:00:00.000Z', endsAt: '2027-02-01T11:00:00.000Z',
      location: 'Room 101', price: 'Free', poster: 'film', description: 'Bring snacks.', attending: false, going: 1,
    }],
    posts: [{ id: uuid(300), club: clubs[0].id, text: 'Welcome to the film society', createdAt: at, likes: 0, liked: false, imageUrls: [], event: null }],
    savedPosts: [],
    listings: [],
  }
}

// A partner sees only the pages they manage.
export const partnerCampus = () => {
  const data = campus()
  data.clubs.push(club(3, 'Sangenjaya Rooms', { canPost: true, orgType: 'partner', category: 'Real estate' }))
  return data
}

export const perk = () => ({
  id: uuid(400), kind: 'perk', title: 'Ten percent off ramen', body: 'Show your student ID.', business_name: 'Ramen Bar',
  coupon_code: 'TUJ10', expires_at: null, image_urls: [], author: { name: 'Ramen Bar' }, created_at: at,
})

export const listing = (n, extra = {}) => ({
  id: uuid(1000 + n), category: 'sales', title: `Listing ${n}`, description: '', price_jpy: 1000 + n, location: null,
  image_urls: [], status: 'active', is_mine: false, author: { name: 'Test student' }, created_at: at, ...extra,
})

export const adminUsers = () => [
  { id: profile('admin').id, full_name: 'Test admin', role: 'admin', avatar_url: null, created_at: at },
  { id: uuid(3), full_name: 'Sam Student', role: 'student', avatar_url: null, created_at: at },
]

export const report = () => ({
  id: uuid(500), kind: 'listing', status: 'open', reason: 'Looks like spam', target_id: uuid(1001),
  target_title: 'Reported desk', target_hidden: false, target_author: { name: 'Sam Student' }, assignee: null, created_at: at,
})
