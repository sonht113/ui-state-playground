import type { User, UserInput } from '../../shared/users.ts'
import { useSaveUser } from '../api.ts'
import { describe } from '../ui.tsx'

/** Adds a user, or changes the given one. */
export function UserForm({ user, onClose }: { user?: User; onClose: () => void }) {
  const save = useSaveUser(user?.id)
  const title = user ? 'Sửa thành viên' : 'Thêm thành viên'

  return (
    <form
      className="user-form"
      aria-label={title}
      onSubmit={(event) => {
        event.preventDefault()
        const input = Object.fromEntries(new FormData(event.currentTarget)) as UserInput
        save.mutate(input, { onSuccess: onClose })
      }}
    >
      <label>
        Tên <input name="name" required defaultValue={user?.name} />
      </label>
      <label>
        Email <input name="email" type="email" required defaultValue={user?.email} />
      </label>
      <label>
        Vai trò{' '}
        <select name="role" defaultValue={user?.role ?? 'member'}>
          <option value="admin">admin</option>
          <option value="member">member</option>
        </select>
      </label>
      <button type="submit" disabled={save.isPending}>
        Lưu
      </button>
      <button type="button" onClick={onClose}>
        Hủy
      </button>
      {save.isError && <p role="alert">Không lưu được. {describe(save.error)}</p>}
    </form>
  )
}
