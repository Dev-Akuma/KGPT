import {
  authenticateSupabaseRequest,
  createSupabaseAdminClient,
} from '../_utils/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = await authenticateSupabaseRequest(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const supabaseAdmin = createSupabaseAdminClient();
    const { error } = await supabaseAdmin.auth.admin.deleteUser(user.id);

    if (error) {
      throw error;
    }

    return res.status(204).end();
  } catch (error) {
    console.error('Account deletion failed:', error);
    return res.status(500).json({ error: 'Unable to delete account. Please try again.' });
  }
}
