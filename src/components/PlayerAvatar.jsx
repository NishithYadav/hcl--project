import React, { useState, useEffect } from 'react'
import { getInitials, getTeamColor } from '../utils/format'

export default function PlayerAvatar({ name, fullName, img, teamCode, size = 'md', ring = false }) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [img, name])

  const color = getTeamColor(teamCode)
  const dims =
    size === 'xl'
      ? 'w-20 h-20 text-2xl'
      : size === 'lg'
        ? 'w-14 h-14 text-lg'
        : size === 'sm'
          ? 'w-8 h-8 text-xs'
          : 'w-10 h-10 text-sm'

  const showImg = img && img.startsWith('http') && !failed

  return (
    <div
      className={`${dims} shrink-0 rounded-full overflow-hidden flex items-center justify-center font-display font-bold tracking-wider select-none relative`}
      style={{
        background: `linear-gradient(135deg, ${color}33 0%, rgba(15,23,42,0.95) 100%)`,
        border: ring ? `2px solid ${color}` : `1px solid ${color}66`,
        boxShadow: ring ? `0 0 24px -4px ${color}55` : 'none',
      }}
    >
      {showImg ? (
        <img
          src={img}
          alt={fullName || name}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
          loading="lazy"
        />
      ) : (
        <span style={{ color }}>{getInitials(fullName || name)}</span>
      )}
    </div>
  )
}
