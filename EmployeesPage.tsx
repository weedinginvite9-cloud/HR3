import React, { useEffect, useState } from 'react';
import { Plus, UserPlus } from 'lucide-react';
import { supabase } from './supabase';
import { useAuth } from './AuthContext';
import { Department, Employee, Shift } from './database';

export function EmployeesPage() {
  const { profile, company, t, locale } = useAuth();
  const isHr = profile?.role === 'hr';

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [search, setSearch] = useState('');

  // Forms
  const [deptName, setDeptName] = useState('');
  const [shiftForm, setShiftForm] = useState({
    name: '',
    start_time: '09:00',
    end_time: '17:00',
    grace_minutes: 15,
  });
  const [empForm, setEmpForm] = useState({
    employee_code: '',
    full_name: '',
    job_title: '',
    phone: '',
    department_id: '',
    shift_id: '',
  });
  const [inviteForm, setInviteForm] = useState({
    email: '',
    full_name: '',
    role: 'employee' as 'employee' | 'manager' | 'accountant',
  });
  const [inviteMessage, setInviteMessage] = useState<string | null>(null);

  const loadData = async () => {
    const [{ data: emps }, { data: depts }, { data: shs }] = await Promise.all([
      supabase.from('employees').select('*').order('created_at', { ascending: false }),
      supabase.from('departments').select('*').order('name'),
      supabase.from('shifts').select('*').order('name'),
    ]);
    setEmployees((emps as Employee[]) || []);
    setDepartments((depts as Department[]) || []);
    setShifts((shs as Shift[]) || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const addDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company || !deptName.trim()) return;
    await supabase.from('departments').insert({ company_id: company.id, name: deptName.trim() });
    setDeptName('');
    loadData();
  };

  const addShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company || !shiftForm.name.trim()) return;
    await supabase.from('shifts').insert({
      company_id: company.id,
      name: shiftForm.name.trim(),
      start_time: shiftForm.start_time,
      end_time: shiftForm.end_time,
      grace_minutes: Number(shiftForm.grace_minutes),
    });
    setShiftForm({ name: '', start_time: '09:00', end_time: '17:00', grace_minutes: 15 });
    loadData();
  };

  const addEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    await supabase.from('employees').insert({
      company_id: company.id,
      employee_code: empForm.employee_code.trim(),
      full_name: empForm.full_name.trim(),
      job_title: empForm.job_title.trim(),
      phone: empForm.phone.trim() || null,
      department_id: empForm.department_id || null,
      shift_id: empForm.shift_id || null,
    });
    setEmpForm({
      employee_code: '',
      full_name: '',
      job_title: '',
      phone: '',
      department_id: '',
      shift_id: '',
    });
    loadData();
  };

  const addInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company || !profile) return;
    setInviteMessage(null);
    const { error } = await supabase.from('company_invitations').insert({
      company_id: company.id,
      email: inviteForm.email.trim().toLowerCase(),
      full_name: inviteForm.full_name.trim(),
      role: inviteForm.role,
      invited_by: profile.id,
    });
    if (error) {
      setInviteMessage(error.message);
      return;
    }
    setInviteForm({ email: '', full_name: '', role: 'employee' });
    setInviteMessage(
      locale === 'ar'
        ? 'تم تسجيل الصلاحية. أنشئ الحساب للموظف في Supabase Auth ليتمكن من الدخول.'
        : 'Role invitation saved. Create the user in Supabase Auth to grant access.'
    );
  };

  const filtered = employees.filter(
    (emp) =>
      emp.full_name.toLowerCase().includes(search.toLowerCase()) ||
      emp.employee_code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {isHr && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Add Department */}
            <form onSubmit={addDepartment} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
              <h3 className="font-semibold text-sm text-slate-800">
                {locale === 'ar' ? 'إضافة قسم' : 'Add Department'}
              </h3>
              <input
                type="text"
                required
                placeholder={locale === 'ar' ? 'اسم القسم' : 'Department name'}
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" /> {t.common.add}
              </button>
            </form>

            {/* Add Shift */}
            <form onSubmit={addShift} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
              <h3 className="font-semibold text-sm text-slate-800">
                {locale === 'ar' ? 'إضافة وردية عمل' : 'Add Work Shift'}
              </h3>
              <input
                type="text"
                required
                placeholder={locale === 'ar' ? 'اسم الوردية' : 'Shift name'}
                value={shiftForm.name}
                onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="time"
                  required
                  value={shiftForm.start_time}
                  onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })}
                  className="px-2 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="time"
                  required
                  value={shiftForm.end_time}
                  onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })}
                  className="px-2 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={shiftForm.grace_minutes}
                  onChange={(e) => setShiftForm({ ...shiftForm, grace_minutes: Number(e.target.value) })}
                  placeholder={locale === 'ar' ? 'سماح (د)' : 'Grace (m)'}
                  className="px-2 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" /> {t.common.add}
              </button>
            </form>

            {/* Add Employee */}
            <form onSubmit={addEmployee} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5">
              <h3 className="font-semibold text-sm text-slate-800">
                {locale === 'ar' ? 'إضافة موظف' : 'Add Employee'}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder={locale === 'ar' ? 'كود الموظف' : 'Code'}
                  value={empForm.employee_code}
                  onChange={(e) => setEmpForm({ ...empForm, employee_code: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={locale === 'ar' ? 'الاسم الكامل' : 'Full Name'}
                  value={empForm.full_name}
                  onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder={locale === 'ar' ? 'المسمى الوظيفي' : 'Job Title'}
                  value={empForm.job_title}
                  onChange={(e) => setEmpForm({ ...empForm, job_title: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  placeholder={locale === 'ar' ? 'الهاتف' : 'Phone'}
                  value={empForm.phone}
                  onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={empForm.department_id}
                  onChange={(e) => setEmpForm({ ...empForm, department_id: e.target.value })}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="">{locale === 'ar' ? 'القسم' : 'Department'}</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  value={empForm.shift_id}
                  onChange={(e) => setEmpForm({ ...empForm, shift_id: e.target.value })}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="">{locale === 'ar' ? 'الوردية' : 'Shift'}</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium"
              >
                <Plus className="w-4 h-4" /> {t.common.add}
              </button>
            </form>
          </div>

          {/* Authorize System User (HR only) */}
          <form
            onSubmit={addInvitation}
            className="bg-white p-4 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                {locale === 'ar' ? 'بريد المستخدم المصرح له' : 'Authorized User Email'}
              </label>
              <input
                type="email"
                required
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">{t.auth.fullName}</label>
              <input
                type="text"
                required
                value={inviteForm.full_name}
                onChange={(e) => setInviteForm({ ...inviteForm, full_name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                {locale === 'ar' ? 'الدور' : 'Role'}
              </label>
              <select
                value={inviteForm.role}
                onChange={(e) =>
                  setInviteForm({
                    ...inviteForm,
                    role: e.target.value as 'employee' | 'manager' | 'accountant',
                  })
                }
                className="w-full px-2 py-2 rounded-lg border border-slate-300 text-sm"
              >
                <option value="employee">{t.roles.employee}</option>
                <option value="manager">{t.roles.manager}</option>
                <option value="accountant">{t.roles.accountant}</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium"
            >
              <UserPlus className="w-4 h-4" />
              {locale === 'ar' ? 'تصريح مستخدم' : 'Authorize User'}
            </button>
            {inviteMessage && (
              <p className="sm:col-span-4 text-xs text-indigo-700">{inviteMessage}</p>
            )}
          </form>
        </>
      )}

      {/* Employee Directory */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-slate-800">
            {locale === 'ar' ? 'دليل الموظفين' : 'Employee Directory'}
          </h3>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.search}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm w-full sm:w-64"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-3 text-start">{locale === 'ar' ? 'الكود' : 'Code'}</th>
                <th className="p-3 text-start">{locale === 'ar' ? 'الاسم' : 'Name'}</th>
                <th className="p-3 text-start">{locale === 'ar' ? 'الوظيفة' : 'Job Title'}</th>
                <th className="p-3 text-start">{locale === 'ar' ? 'القسم' : 'Department'}</th>
                <th className="p-3 text-start">{locale === 'ar' ? 'الوردية' : 'Shift'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50">
                    <td className="p-3 font-mono text-xs">{emp.employee_code}</td>
                    <td className="p-3 font-medium text-slate-900">{emp.full_name}</td>
                    <td className="p-3 text-slate-600">{emp.job_title}</td>
                    <td className="p-3 text-slate-600">
                      {departments.find((d) => d.id === emp.department_id)?.name || '—'}
                    </td>
                    <td className="p-3 text-slate-600">
                      {shifts.find((s) => s.id === emp.shift_id)?.name || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
