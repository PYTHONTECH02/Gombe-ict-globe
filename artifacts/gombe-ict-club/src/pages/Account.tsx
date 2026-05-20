import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useLocation } from 'wouter';
import { useToast } from '@/hooks/use-toast';

export default function Account() {
  const { user, profile, role } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [users, setUsers] = useState<any[]>([]);
  const [searchEmail, setSearchEmail] = useState('');

  useEffect(() => {
    if (!user) {
      setLocation('/auth');
      return;
    }
    if (profile?.full_name) {
      setFullName(profile.full_name);
    }
    if (role === 'super_admin') {
      fetchUsers();
    }
  }, [user, profile, role]);

  const fetchUsers = async () => {
    try {
      const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      if (data) setUsers(data);
    } catch(e) {}
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('profiles').update({ full_name: fullName }).eq('id', user.id);
      if (error) throw error;
      toast({ title: 'Profile updated' });
    } catch(e: any) {
      toast({ variant: 'destructive', title: 'Error', description: e.message });
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (targetUserId: string, newRole: string) => {
    try {
      const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', targetUserId);
      if (error) throw error;
      toast({ title: 'Role updated' });
      fetchUsers();
    } catch(e: any) {
      toast({ variant: 'destructive', title: 'Error', description: e.message });
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setLocation('/');
  };

  if (!user || !profile) return <div className="p-12 text-center">Loading...</div>;

  return (
    <div className="flex-1 bg-[#F2EDE4] text-[#0A0A0A] p-6 md:p-12 min-h-[calc(100vh-60px)]">
      <div className="max-w-4xl mx-auto space-y-12">
        <h1 className="font-display text-6xl md:text-8xl border-b-[4px] border-[#0A0A0A] pb-4">ACCOUNT</h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Profile Card */}
          <div className="bg-white border-[3px] border-[#0A0A0A] neubrutalism-box p-8">
            <h2 className="font-display text-3xl mb-6 text-[#2563FF]">PROFILE</h2>
            
            <div className="flex items-center gap-6 mb-8">
              <div className="w-24 h-24 rounded-full bg-[#C44DFF] border-[3px] border-[#0A0A0A] flex items-center justify-center font-display text-5xl">
                {profile.full_name?.charAt(0).toUpperCase() || profile.email.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="inline-block bg-[#0A0A0A] text-white px-3 py-1 font-bold uppercase text-xs tracking-widest border-[2px] border-[#0A0A0A] mb-2">
                  {role?.replace('_', ' ')}
                </div>
                <p className="font-bold text-gray-500">{profile.email}</p>
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="font-bold uppercase text-xs mb-1 block">Full Name</label>
                <input 
                  value={fullName} 
                  onChange={e=>setFullName(e.target.value)} 
                  className="w-full border-[3px] border-[#0A0A0A] p-3 font-bold bg-[#F2EDE4]" 
                />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-[#FFE500] text-[#0A0A0A] font-bold uppercase py-3 border-[3px] border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors disabled:opacity-50">
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>

          {/* Session/Security Card */}
          <div className="bg-[#0A0A0A] text-white border-[3px] border-[#0A0A0A] neubrutalism-box p-8">
            <h2 className="font-display text-3xl mb-6 text-[#00E676]">SECURITY</h2>
            
            <div className="space-y-6">
              <div>
                <p className="text-gray-400 font-bold uppercase text-xs mb-1">Member Since</p>
                <p className="font-bold text-lg">{new Date(profile.created_at).toLocaleDateString()}</p>
              </div>
              
              <div className="pt-6 border-t-[3px] border-gray-800">
                <button 
                  onClick={async () => {
                    const { error } = await supabase.auth.resetPasswordForEmail(profile.email);
                    if (!error) toast({ title: 'Reset email sent!' });
                  }}
                  className="w-full bg-white text-[#0A0A0A] font-bold uppercase py-3 border-[3px] border-[#0A0A0A] hover:bg-gray-200 mb-4"
                >
                  Send Password Reset
                </button>
                
                <button 
                  onClick={handleSignOut}
                  className="w-full bg-transparent text-white font-bold uppercase py-3 border-[3px] border-white hover:bg-white hover:text-[#0A0A0A] transition-colors"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Super Admin Section */}
        {role === 'super_admin' && (
          <div className="bg-[#FF3B3B] border-[3px] border-[#0A0A0A] neubrutalism-box p-8">
            <h2 className="font-display text-4xl mb-2 text-[#0A0A0A]">SUPER ADMIN CONSOLE</h2>
            <p className="font-bold mb-8 text-[#0A0A0A]">Manage user roles and system access.</p>
            
            <input 
              placeholder="Search users by email..." 
              value={searchEmail}
              onChange={e=>setSearchEmail(e.target.value)}
              className="w-full border-[3px] border-[#0A0A0A] p-3 font-bold mb-6"
            />
            
            <div className="bg-white border-[3px] border-[#0A0A0A] overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-gray-100 border-b-[3px] border-[#0A0A0A]">
                  <tr>
                    <th className="p-3 font-bold text-xs uppercase">Email / Name</th>
                    <th className="p-3 font-bold text-xs uppercase">Role</th>
                    <th className="p-3 font-bold text-xs uppercase text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.filter(u => u.email.includes(searchEmail.toLowerCase())).map(u => (
                    <tr key={u.id} className="border-b border-gray-200 last:border-0">
                      <td className="p-3">
                        <p className="font-bold text-sm">{u.email}</p>
                        <p className="text-xs text-gray-500">{u.full_name}</p>
                      </td>
                      <td className="p-3">
                        <span className="bg-gray-200 px-2 py-1 text-xs font-bold uppercase border border-gray-400">{u.role}</span>
                      </td>
                      <td className="p-3 text-right">
                        {u.role !== 'super_admin' && (
                          <select 
                            value={u.role} 
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            className="bg-white border-[2px] border-[#0A0A0A] text-xs font-bold p-1 uppercase cursor-pointer"
                          >
                            <option value="student">Student</option>
                            <option value="admin">Admin</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
